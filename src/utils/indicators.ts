import { Candle, IndicatorValues } from '../types/trading';

export function calculateSMA(data: number[], period: number): (number | undefined)[] {
  const result: (number | undefined)[] = new Array(data.length).fill(undefined);
  if (data.length < period) return result;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i];
  }
  result[period - 1] = sum / period;

  for (let i = period; i < data.length; i++) {
    sum = sum - data[i - period] + data[i];
    result[i] = sum / period;
  }
  return result;
}

export function calculateEMA(data: number[], period: number): (number | undefined)[] {
  const result: (number | undefined)[] = new Array(data.length).fill(undefined);
  if (data.length < period) return result;

  const k = 2 / (period + 1);

  // Initialize with SMA
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i];
  }
  let prevEMA = sum / period;
  result[period - 1] = prevEMA;

  for (let i = period; i < data.length; i++) {
    const currentEMA = data[i] * k + prevEMA * (1 - k);
    result[i] = currentEMA;
    prevEMA = currentEMA;
  }
  return result;
}

export function calculateBollingerBands(
  closes: number[],
  period: number = 20,
  stdDevMultiplier: number = 2
): {
  upper: (number | undefined)[];
  middle: (number | undefined)[];
  lower: (number | undefined)[];
} {
  const middle = calculateSMA(closes, period);
  const upper: (number | undefined)[] = new Array(closes.length).fill(undefined);
  const lower: (number | undefined)[] = new Array(closes.length).fill(undefined);

  for (let i = period - 1; i < closes.length; i++) {
    const m = middle[i];
    if (m === undefined) continue;

    let varianceSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      varianceSum += Math.pow(closes[j] - m, 2);
    }
    const stdDev = Math.sqrt(varianceSum / period);
    upper[i] = m + stdDevMultiplier * stdDev;
    lower[i] = m - stdDevMultiplier * stdDev;
  }

  return { upper, middle, lower };
}

export function calculateRSI(closes: number[], period: number = 14): (number | undefined)[] {
  const result: (number | undefined)[] = new Array(closes.length).fill(undefined);
  if (closes.length <= period) return result;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const change = closes[i] - closes[i - 1];
    if (change >= 0) gains += change;
    else losses += Math.abs(change);
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  if (avgLoss === 0) {
    result[period] = 100;
  } else {
    const rs = avgGain / avgLoss;
    result[period] = 100 - (100 / (1 + rs));
  }

  for (let i = period + 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    const gain = change >= 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) {
      result[i] = 100;
    } else {
      const rs = avgGain / avgLoss;
      result[i] = 100 - (100 / (1 + rs));
    }
  }

  return result;
}

export function calculateMACD(
  closes: number[],
  fastPeriod: number = 12,
  slowPeriod: number = 26,
  signalPeriod: number = 9
): {
  macdLine: (number | undefined)[];
  signalLine: (number | undefined)[];
  histogram: (number | undefined)[];
} {
  const fastEMA = calculateEMA(closes, fastPeriod);
  const slowEMA = calculateEMA(closes, slowPeriod);

  const macdLine: (number | undefined)[] = new Array(closes.length).fill(undefined);
  const rawMacdValues: number[] = [];
  const validIndices: number[] = [];

  for (let i = 0; i < closes.length; i++) {
    const f = fastEMA[i];
    const s = slowEMA[i];
    if (f !== undefined && s !== undefined) {
      const diff = f - s;
      macdLine[i] = diff;
      rawMacdValues.push(diff);
      validIndices.push(i);
    }
  }

  const signalLineRaw = calculateEMA(rawMacdValues, signalPeriod);
  const signalLine: (number | undefined)[] = new Array(closes.length).fill(undefined);
  const histogram: (number | undefined)[] = new Array(closes.length).fill(undefined);

  for (let j = 0; j < signalLineRaw.length; j++) {
    const originalIdx = validIndices[j];
    const sig = signalLineRaw[j];
    signalLine[originalIdx] = sig;

    const macdVal = macdLine[originalIdx];
    if (macdVal !== undefined && sig !== undefined) {
      histogram[originalIdx] = macdVal - sig;
    }
  }

  return { macdLine, signalLine, histogram };
}

export function calculateATR(candles: Candle[], period: number = 14): (number | undefined)[] {
  const result: (number | undefined)[] = new Array(candles.length).fill(undefined);
  if (candles.length < 2) return result;

  const trueRanges: number[] = [candles[0].high - candles[0].low];

  for (let i = 1; i < candles.length; i++) {
    const current = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      current.high - current.low,
      Math.abs(current.high - prevClose),
      Math.abs(current.low - prevClose)
    );
    trueRanges.push(tr);
  }

  if (trueRanges.length < period) return result;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += trueRanges[i];
  }
  let prevATR = sum / period;
  result[period - 1] = prevATR;

  for (let i = period; i < candles.length; i++) {
    const currentATR = (prevATR * (period - 1) + trueRanges[i]) / period;
    result[i] = currentATR;
    prevATR = currentATR;
  }

  return result;
}

export function calculateVWAP(candles: Candle[]): (number | undefined)[] {
  const result: (number | undefined)[] = new Array(candles.length).fill(undefined);
  if (candles.length === 0) return result;

  let cumulativePV = 0;
  let cumulativeVol = 0;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const typicalPrice = (c.high + c.low + c.close) / 3;
    const vol = Math.max(0.0001, c.volume);
    cumulativePV += typicalPrice * vol;
    cumulativeVol += vol;
    result[i] = cumulativePV / cumulativeVol;
  }

  return result;
}

export function calculateSupertrend(
  candles: Candle[],
  period: number = 10,
  multiplier: number = 3
): {
  values: (number | undefined)[];
  directions: ('up' | 'down' | undefined)[];
} {
  const atr = calculateATR(candles, period);
  const values: (number | undefined)[] = new Array(candles.length).fill(undefined);
  const directions: ('up' | 'down' | undefined)[] = new Array(candles.length).fill(undefined);

  const finalUpper: (number | undefined)[] = new Array(candles.length).fill(undefined);
  const finalLower: (number | undefined)[] = new Array(candles.length).fill(undefined);

  for (let i = 0; i < candles.length; i++) {
    const curAtr = atr[i];
    if (curAtr === undefined) continue;

    const hl2 = (candles[i].high + candles[i].low) / 2;
    const basicUpper = hl2 + multiplier * curAtr;
    const basicLower = hl2 - multiplier * curAtr;

    if (i === period - 1 || finalUpper[i - 1] === undefined || finalLower[i - 1] === undefined) {
      finalUpper[i] = basicUpper;
      finalLower[i] = basicLower;
      const isUp = candles[i].close >= hl2;
      directions[i] = isUp ? 'up' : 'down';
      values[i] = isUp ? basicLower : basicUpper;
      continue;
    }

    const prevUpper = finalUpper[i - 1]!;
    const prevLower = finalLower[i - 1]!;
    const prevClose = candles[i - 1].close;

    finalUpper[i] = basicUpper < prevUpper || prevClose > prevUpper ? basicUpper : prevUpper;
    finalLower[i] = basicLower > prevLower || prevClose < prevLower ? basicLower : prevLower;

    const prevDir = directions[i - 1];
    if (prevDir === 'up') {
      if (candles[i].close < finalLower[i]!) {
        directions[i] = 'down';
        values[i] = finalUpper[i];
      } else {
        directions[i] = 'up';
        values[i] = finalLower[i];
      }
    } else {
      if (candles[i].close > finalUpper[i]!) {
        directions[i] = 'up';
        values[i] = finalLower[i];
      } else {
        directions[i] = 'down';
        values[i] = finalUpper[i];
      }
    }
  }

  return { values, directions };
}

export function calculateAllIndicators(candles: Candle[]): IndicatorValues[] {
  const closes = candles.map(c => c.close);
  const ema9 = calculateEMA(closes, 9);
  const ema21 = calculateEMA(closes, 21);
  const ema50 = calculateEMA(closes, 50);
  const ema200 = calculateEMA(closes, 200);
  const sma20 = calculateSMA(closes, 20);
  const vwap = calculateVWAP(candles);
  const bb = calculateBollingerBands(closes, 20, 2);
  const rsi = calculateRSI(closes, 14);
  const macd = calculateMACD(closes, 12, 26, 9);
  const atr = calculateATR(candles, 14);
  const supertrend = calculateSupertrend(candles, 10, 3);

  return candles.map((_, i) => ({
    ema9: ema9[i],
    ema21: ema21[i],
    ema50: ema50[i],
    ema200: ema200[i],
    sma20: sma20[i],
    vwap: vwap[i],
    bbUpper: bb.upper[i],
    bbMiddle: bb.middle[i],
    bbLower: bb.lower[i],
    rsi: rsi[i],
    macdLine: macd.macdLine[i],
    macdSignal: macd.signalLine[i],
    macdHist: macd.histogram[i],
    atr: atr[i],
    supertrend: supertrend.values[i],
    supertrendDir: supertrend.directions[i],
  }));
}
