import { Candle, HistoricalPredictionPoint, PredictionCone, PredictionModelType, PredictionPoint, Timeframe } from '../types/trading';
import { calculateAllIndicators } from './indicators';

export function getTimeframeIntervalMs(timeframe: Timeframe): number {
  switch (timeframe) {
    case '1s': return 1000;
    case '1m': return 60 * 1000;
    case '5m': return 5 * 60 * 1000;
    case '15m': return 15 * 60 * 1000;
    case '1h': return 60 * 60 * 1000;
    case '4h': return 4 * 60 * 60 * 1000;
    case '1D': return 24 * 60 * 60 * 1000;
    default: return 60 * 1000;
  }
}

/**
 * Computes future price extrapolation and expanding Cone of Uncertainty.
 * Strictly adheres to:
 * 1. The Stitching Anchor: index 0 is exact latestCandle timestamp and close.
 * 2. The Cone of Uncertainty: 0 error margin at step 0, widening rightward by sqrt(t).
 * 3. Future timestamps extending accurately past the last candle.
 */
export function generatePredictiveCone(
  candles: Candle[],
  timeframe: Timeframe,
  horizon: number = 30,
  modelType: PredictionModelType = 'momentum_drift'
): PredictionCone {
  if (candles.length === 0) {
    const fallbackCandle: Candle = {
      timestamp: Date.now(),
      open: 100,
      high: 100,
      low: 100,
      close: 100,
      volume: 0,
    };
    return {
      stitchingAnchor: fallbackCandle,
      horizonCandles: horizon,
      modelType,
      expectedPath: [{ timestamp: fallbackCandle.timestamp, price: 100 }],
      upperBand95: [{ timestamp: fallbackCandle.timestamp, price: 100 }],
      lowerBand95: [{ timestamp: fallbackCandle.timestamp, price: 100 }],
      upperBand70: [{ timestamp: fallbackCandle.timestamp, price: 100 }],
      lowerBand70: [{ timestamp: fallbackCandle.timestamp, price: 100 }],
      bullPath: [{ timestamp: fallbackCandle.timestamp, price: 100 }],
      bearPath: [{ timestamp: fallbackCandle.timestamp, price: 100 }],
      monteCarloPaths: [],
      historicalPredictions: [],
      confidenceScore: 50,
      trendDirection: 'NEUTRAL',
      projectedReturnPct: 0,
      volatilityEstimate: 0,
    };
  }

  const latestCandle = candles[candles.length - 1];
  const stepMs = getTimeframeIntervalMs(timeframe);
  const anchorPrice = latestCandle.close;
  const anchorTime = latestCandle.timestamp;

  // Compute indicators for modeling
  const indicators = calculateAllIndicators(candles);
  const latestInd = indicators[indicators.length - 1];

  // Estimate recent volatility (ATR or sample stdev of returns)
  const lookback = Math.min(30, candles.length - 1);
  const recentCloses = candles.slice(-lookback).map(c => c.close);
  let sumSqDiff = 0;
  for (let i = 1; i < recentCloses.length; i++) {
    const ret = Math.log(recentCloses[i] / recentCloses[i - 1]);
    sumSqDiff += ret * ret;
  }
  const perStepVol = Math.sqrt(sumSqDiff / (lookback - 1 || 1));
  const baseATR = latestInd.atr || (anchorPrice * 0.005);
  const normalizedStepVol = Math.max(0.0015, Math.min(0.035, perStepVol || (baseATR / anchorPrice)));

  // Calculate drift per step based on chosen model
  let driftPerStep = 0;
  let modelConfidence = 78;

  // 1. Momentum & EMA slope
  const ema9 = latestInd.ema9 || anchorPrice;
  const ema21 = latestInd.ema21 || anchorPrice;
  const ema50 = latestInd.ema50 || anchorPrice;
  const rsi = latestInd.rsi || 50;

  // Slope of last 10 candles
  const regressionN = Math.min(10, candles.length);
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < regressionN; i++) {
    const idx = candles.length - regressionN + i;
    const y = candles[idx].close;
    sumX += i;
    sumY += y;
    sumXY += i * y;
    sumXX += i * i;
  }
  const slope = (regressionN * sumXY - sumX * sumY) / (regressionN * sumXX - sumX * sumX || 1);
  const normalizedSlope = slope / anchorPrice;

  switch (modelType) {
    case 'momentum_drift': {
      const emaSpreadPct = (ema9 - ema21) / anchorPrice;
      const rsiDrift = (rsi - 50) / 100 * 0.003;
      driftPerStep = (normalizedSlope * 0.45) + (emaSpreadPct * 0.35) + rsiDrift;
      // Dampen drift to prevent unreal runaway
      driftPerStep = Math.max(-0.004, Math.min(0.004, driftPerStep));
      modelConfidence = 82 - Math.abs(rsi - 50) * 0.2;
      break;
    }
    case 'mean_reversion': {
      // Revert toward EMA 50 or EMA 200
      const targetMean = ema50;
      const meanGapPct = (targetMean - anchorPrice) / anchorPrice;
      // Half-life decay toward mean
      driftPerStep = (meanGapPct / horizon) * 0.75;
      modelConfidence = 75;
      break;
    }
    case 'volatility_breakout': {
      const bbUpper = latestInd.bbUpper || anchorPrice * 1.02;
      const bbLower = latestInd.bbLower || anchorPrice * 0.98;
      const bbWidth = (bbUpper - bbLower) / anchorPrice;
      const isSqueezing = bbWidth < 0.02;
      const directionalBias = anchorPrice > (latestInd.bbMiddle || anchorPrice) ? 1 : -1;
      driftPerStep = directionalBias * (isSqueezing ? 0.0025 : 0.0015);
      modelConfidence = isSqueezing ? 88 : 72;
      break;
    }
    case 'monte_carlo':
    default: {
      const emaSpreadPct = (ema9 - ema21) / anchorPrice;
      driftPerStep = emaSpreadPct * 0.3;
      modelConfidence = 76;
      break;
    }
  }

  // 1. THE STITCHING ANCHOR: Point 0 MUST be the exact current candle timestamp and close
  const expectedPath: PredictionPoint[] = [{ timestamp: anchorTime, price: anchorPrice }];
  const upperBand95: PredictionPoint[] = [{ timestamp: anchorTime, price: anchorPrice }];
  const lowerBand95: PredictionPoint[] = [{ timestamp: anchorTime, price: anchorPrice }];
  const upperBand70: PredictionPoint[] = [{ timestamp: anchorTime, price: anchorPrice }];
  const lowerBand70: PredictionPoint[] = [{ timestamp: anchorTime, price: anchorPrice }];
  const bullPath: PredictionPoint[] = [{ timestamp: anchorTime, price: anchorPrice }];
  const bearPath: PredictionPoint[] = [{ timestamp: anchorTime, price: anchorPrice }];

  // 2. CONE OF UNCERTAINTY (EXPANDING MARGINS):
  // For step t = 1..horizon:
  // Uncertainty margin expands with sqrt(t)
  for (let t = 1; t <= horizon; t++) {
    const timestamp = anchorTime + t * stepMs;
    // Expected central trajectory with realistic momentum saturation
    const decayFactor = Math.exp(-t / (horizon * 0.8));
    const cumulativeDrift = driftPerStep * t * (0.6 + 0.4 * decayFactor);
    const meanPrice = anchorPrice * (1 + cumulativeDrift);

    // Standard deviation widening by square-root of time (Brownian dispersion)
    // margin starts strictly at 0 at t=0 and grows rightward
    const sigmaT = anchorPrice * normalizedStepVol * Math.sqrt(t);

    // 95% Confidence Interval (~1.96 sigma)
    const margin95 = sigmaT * 1.96;
    // 70% Confidence Interval (~1.04 sigma)
    const margin70 = sigmaT * 1.04;

    expectedPath.push({ timestamp, price: meanPrice });
    upperBand95.push({ timestamp, price: meanPrice + margin95 });
    lowerBand95.push({ timestamp, price: Math.max(0.0001, meanPrice - margin95) });
    upperBand70.push({ timestamp, price: meanPrice + margin70 });
    lowerBand70.push({ timestamp, price: Math.max(0.0001, meanPrice - margin70) });

    // Bullish outlier pathway (neon green #00e676)
    const bullDrift = cumulativeDrift + (margin70 * 0.85) / anchorPrice;
    bullPath.push({ timestamp, price: anchorPrice * (1 + bullDrift) });

    // Bearish outlier pathway (neon red #ff1744)
    const bearDrift = cumulativeDrift - (margin70 * 0.85) / anchorPrice;
    bearPath.push({ timestamp, price: Math.max(0.0001, anchorPrice * (1 + bearDrift)) });
  }

  // 3. Monte Carlo Fan: 8 stochastic realization paths anchored at anchorPrice
  const monteCarloPaths: PredictionPoint[][] = [];
  const numSimulations = 8;
  for (let s = 0; s < numSimulations; s++) {
    const path: PredictionPoint[] = [{ timestamp: anchorTime, price: anchorPrice }];
    let currentSimPrice = anchorPrice;
    for (let t = 1; t <= horizon; t++) {
      const timestamp = anchorTime + t * stepMs;
      // Box-Muller transform for standard normal random variable
      const u1 = Math.random() || 0.0001;
      const u2 = Math.random() || 0.0001;
      const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
      const stepReturn = driftPerStep + normalizedStepVol * z;
      currentSimPrice = currentSimPrice * (1 + stepReturn);
      path.push({ timestamp, price: Math.max(0.0001, currentSimPrice) });
    }
    monteCarloPaths.push(path);
  }

  // 4. Historical Backtested Prediction Validation Points
  // For recent candles, calculate what the model predicted for each candle vs actual value
  const historicalPredictions: HistoricalPredictionPoint[] = [];
  const evalLookback = Math.min(25, candles.length - 2);
  const startEvalIdx = Math.max(1, candles.length - 1 - evalLookback);

  for (let i = startEvalIdx; i < candles.length; i++) {
    const c = candles[i];
    const prevC = candles[i - 1];
    const prevInd = indicators[i - 1];
    
    // Model estimated price at step i based on trend momentum and EMA slope at i-1
    const pEma9 = prevInd?.ema9 || prevC.close;
    const pEma21 = prevInd?.ema21 || prevC.close;
    const pRsi = prevInd?.rsi || 50;
    const histDrift = ((pEma9 - pEma21) / prevC.close) * 0.45 + ((pRsi - 50) / 100) * 0.0025;
    
    const predictedPrice = +(prevC.close * (1 + histDrift)).toFixed(4);
    const actualPrice = c.close;
    const delta = +(predictedPrice - actualPrice).toFixed(4);
    const deltaPct = +((delta / actualPrice) * 100).toFixed(2);

    historicalPredictions.push({
      timestamp: c.timestamp,
      actualPrice,
      predictedPrice,
      delta,
      deltaPct,
      direction: delta >= 0 ? 'UP' : 'DOWN',
      candleIndex: i,
    });
  }

  const finalExpected = expectedPath[expectedPath.length - 1].price;
  const projectedReturnPct = ((finalExpected - anchorPrice) / anchorPrice) * 100;
  const trendDirection = projectedReturnPct > 0.4 ? 'BULLISH' : projectedReturnPct < -0.4 ? 'BEARISH' : 'NEUTRAL';

  return {
    stitchingAnchor: latestCandle,
    horizonCandles: horizon,
    modelType,
    expectedPath,
    upperBand95,
    lowerBand95,
    upperBand70,
    lowerBand70,
    bullPath,
    bearPath,
    monteCarloPaths,
    historicalPredictions,
    confidenceScore: Math.round(modelConfidence),
    trendDirection,
    projectedReturnPct,
    volatilityEstimate: normalizedStepVol * 100,
  };
}
