import { Candle, IndicatorValues, PredictionDeltaPoint, PredictionModelType } from '../types/trading';

/**
 * Calculates prediction delta data points for historical candles.
 * Runs in the main tick/update loop and computes the difference between
 * actual closes and model predictions.
 */
export function calculatePredictionDeltas(
  candles: Candle[],
  indicators: IndicatorValues[],
  predictionModel: PredictionModelType = 'momentum_drift',
  lookbackCount: number = 32
): PredictionDeltaPoint[] {
  if (!candles || candles.length < 3) return [];

  const deltas: PredictionDeltaPoint[] = [];
  const evalLookback = Math.min(lookbackCount, candles.length - 1);
  const startIdx = Math.max(1, candles.length - evalLookback);

  for (let i = startIdx; i < candles.length; i++) {
    const curCandle = candles[i];
    const prevCandle = candles[i - 1];
    const prevInd = indicators[i - 1];

    const ema9 = prevInd?.ema9 || prevCandle.close;
    const ema21 = prevInd?.ema21 || prevCandle.close;
    const rsi = prevInd?.rsi || 50;

    let modelDrift = 0;
    if (predictionModel === 'mean_reversion') {
      const ema50 = prevInd?.ema50 || prevCandle.close;
      modelDrift = ((ema50 - prevCandle.close) / prevCandle.close) * 0.18;
    } else if (predictionModel === 'volatility_breakout') {
      const bbMiddle = prevInd?.bbMiddle || prevCandle.close;
      const dir = prevCandle.close >= bbMiddle ? 1 : -1;
      modelDrift = dir * 0.0022;
    } else {
      // momentum_drift / monte_carlo
      const emaSpread = (ema9 - ema21) / prevCandle.close;
      const rsiDrift = ((rsi - 50) / 100) * 0.003;
      modelDrift = emaSpread * 0.48 + rsiDrift;
    }

    const predictedPrice = +(prevCandle.close * (1 + modelDrift)).toFixed(4);
    const actualClose = curCandle.close;
    const delta = +(predictedPrice - actualClose).toFixed(4);
    const deltaPct = actualClose > 0 ? +((delta / actualClose) * 100).toFixed(2) : 0;
    const direction: 'UP' | 'DOWN' = predictedPrice >= actualClose ? 'UP' : 'DOWN';

    deltas.push({
      timestamp: curCandle.timestamp,
      candleIndex: i,
      actualClose,
      predictedPrice,
      delta,
      deltaPct,
      direction,
    });
  }

  return deltas;
}
