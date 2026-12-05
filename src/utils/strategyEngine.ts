import {
  AlgorithmicStrategy,
  BotSignalEvent,
  Candle,
  CustomRule,
  IndicatorValues,
  Order,
  Position,
  PredictionCone,
  TradeHistoryItem
} from '../types/trading';

export const DEFAULT_STRATEGIES: AlgorithmicStrategy[] = [
  {
    id: 'strat-ema-cross',
    name: 'EMA 9/21 Ribbon Cross',
    description: 'Trend-following strategy executing long entries when fast EMA(9) crosses above slow EMA(21) and short/exit on bearish crossover.',
    type: 'ema_cross',
    enabled: true,
    timeframe: '1m',
    risk: {
      stopLossPct: 1.5,
      takeProfitPct: 3.2,
      positionSizePct: 20,
      leverage: 3,
    },
    params: {
      fastPeriod: 9,
      slowPeriod: 21,
      requireTrendFilter: true, // price > EMA 50
    },
    stats: {
      totalTrades: 38,
      winningTrades: 24,
      totalPnL: 1420.50,
      winRate: 63.1,
      profitFactor: 2.15,
      lastAction: 'HOLD',
    },
  },
  {
    id: 'strat-rsi-reversal',
    name: 'RSI Statistical Reversion',
    description: 'Counter-trend strategy identifying oversold exhaustion (<30) for explosive long bounces, and overbought levels (>70) for short hedges.',
    type: 'rsi_reversal',
    enabled: true,
    timeframe: '5m',
    risk: {
      stopLossPct: 1.2,
      takeProfitPct: 2.5,
      positionSizePct: 15,
      leverage: 2,
    },
    params: {
      rsiPeriod: 14,
      oversoldThreshold: 30,
      overboughtThreshold: 70,
    },
    stats: {
      totalTrades: 29,
      winningTrades: 20,
      totalPnL: 980.20,
      winRate: 68.9,
      profitFactor: 2.42,
      lastAction: 'HOLD',
    },
  },
  {
    id: 'strat-cone-forecast',
    name: 'Predictive Horizon Drift Model',
    description: 'Algorithmic execution based on extrapolated trend drift and Cone of Uncertainty bounds. Enters when projected return exceeds +1.2% with >75% confidence.',
    type: 'ai_cone_forecast',
    enabled: true,
    timeframe: '1m',
    risk: {
      stopLossPct: 1.8,
      takeProfitPct: 4.0,
      positionSizePct: 25,
      leverage: 5,
    },
    params: {
      minProjectedReturnPct: 1.2,
      minConfidenceScore: 75,
      useConeMarginStopLoss: true,
    },
    stats: {
      totalTrades: 42,
      winningTrades: 28,
      totalPnL: 2150.80,
      winRate: 66.7,
      profitFactor: 2.68,
      lastAction: 'BUY',
    },
  },
  {
    id: 'strat-bollinger-squeeze',
    name: 'Bollinger Volatility Breakout',
    description: 'Capitalizes on low volatility compression squeezes followed by aggressive expansion outside the 2.0 standard deviation bands.',
    type: 'bollinger_squeeze',
    enabled: false,
    timeframe: '15m',
    risk: {
      stopLossPct: 2.0,
      takeProfitPct: 4.5,
      positionSizePct: 15,
      leverage: 3,
    },
    params: {
      bbPeriod: 20,
      stdDev: 2.0,
      bandwidthThreshold: 0.03,
    },
    stats: {
      totalTrades: 19,
      winningTrades: 11,
      totalPnL: 520.40,
      winRate: 57.8,
      profitFactor: 1.74,
      lastAction: 'HOLD',
    },
  },
  {
    id: 'strat-macd-momentum',
    name: 'MACD Divergence & Impulse',
    description: 'Momentum acceleration system capturing MACD histogram expansions and zero-line crossovers for high-probability impulse runs.',
    type: 'macd_momentum',
    enabled: false,
    timeframe: '5m',
    risk: {
      stopLossPct: 1.5,
      takeProfitPct: 3.5,
      positionSizePct: 20,
      leverage: 2,
    },
    params: {
      fast: 12,
      slow: 26,
      signal: 9,
    },
    stats: {
      totalTrades: 25,
      winningTrades: 15,
      totalPnL: 740.10,
      winRate: 60.0,
      profitFactor: 1.95,
      lastAction: 'HOLD',
    },
  },
];

export function evaluateStrategySignal(
  strategy: AlgorithmicStrategy,
  candles: Candle[],
  indicators: IndicatorValues[],
  cone: PredictionCone,
  symbol: string
): BotSignalEvent | null {
  if (!strategy.enabled || candles.length < 25) return null;

  const currentCandle = candles[candles.length - 1];
  const prevCandle = candles[candles.length - 2];
  const curInd = indicators[indicators.length - 1];
  const prevInd = indicators[indicators.length - 2];

  if (!curInd || !prevInd) return null;

  const price = currentCandle.close;

  switch (strategy.type) {
    case 'ema_cross': {
      const fastCur = curInd.ema9;
      const slowCur = curInd.ema21;
      const fastPrev = prevInd.ema9;
      const slowPrev = prevInd.ema21;

      if (fastCur && slowCur && fastPrev && slowPrev) {
        // Bullish crossover
        if (fastPrev <= slowPrev && fastCur > slowCur) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'BUY',
            reason: `Fast EMA(9) crossed above Slow EMA(21) at $${price.toFixed(2)}`,
            price,
            executed: false,
          };
        }
        // Bearish crossover
        if (fastPrev >= slowPrev && fastCur < slowCur) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'SELL',
            reason: `Fast EMA(9) crossed below Slow EMA(21) at $${price.toFixed(2)}`,
            price,
            executed: false,
          };
        }
      }
      break;
    }

    case 'rsi_reversal': {
      const rsiCur = curInd.rsi;
      const rsiPrev = prevInd.rsi;
      const oversold = Number(strategy.params.oversoldThreshold || 30);
      const overbought = Number(strategy.params.overboughtThreshold || 70);

      if (rsiCur !== undefined && rsiPrev !== undefined) {
        // Oversold bounce
        if (rsiPrev < oversold && rsiCur >= oversold) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'BUY',
            reason: `RSI bounced out of oversold zone (${rsiCur.toFixed(1)} > ${oversold})`,
            price,
            executed: false,
          };
        }
        // Overbought reversal
        if (rsiPrev > overbought && rsiCur <= overbought) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'SELL',
            reason: `RSI rejected from overbought zone (${rsiCur.toFixed(1)} < ${overbought})`,
            price,
            executed: false,
          };
        }
      }
      break;
    }

    case 'ai_cone_forecast': {
      const minReturn = Number(strategy.params.minProjectedReturnPct || 1.2);
      const minConf = Number(strategy.params.minConfidenceScore || 75);

      if (cone.confidenceScore >= minConf) {
        if (cone.projectedReturnPct >= minReturn) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'BUY',
            reason: `Predictive Cone projects +${cone.projectedReturnPct.toFixed(2)}% drift with ${cone.confidenceScore}% confidence`,
            price,
            executed: false,
          };
        } else if (cone.projectedReturnPct <= -minReturn) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'SELL',
            reason: `Predictive Cone projects ${cone.projectedReturnPct.toFixed(2)}% drop with ${cone.confidenceScore}% confidence`,
            price,
            executed: false,
          };
        }
      }
      break;
    }

    case 'bollinger_squeeze': {
      const upper = curInd.bbUpper;
      const lower = curInd.bbLower;
      if (upper && lower) {
        if (price > upper && prevCandle.close <= (prevInd.bbUpper || upper)) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'BUY',
            reason: `Price broke out above Upper Bollinger Band ($${upper.toFixed(2)})`,
            price,
            executed: false,
          };
        }
        if (price < lower && prevCandle.close >= (prevInd.bbLower || lower)) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'SELL',
            reason: `Price broke down below Lower Bollinger Band ($${lower.toFixed(2)})`,
            price,
            executed: false,
          };
        }
      }
      break;
    }

    case 'macd_momentum': {
      const histCur = curInd.macdHist;
      const histPrev = prevInd.macdHist;
      if (histCur !== undefined && histPrev !== undefined) {
        if (histPrev <= 0 && histCur > 0) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'BUY',
            reason: `MACD Histogram turned positive (+${histCur.toFixed(2)})`,
            price,
            executed: false,
          };
        }
        if (histPrev >= 0 && histCur < 0) {
          return {
            id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            timestamp: Date.now(),
            strategyId: strategy.id,
            strategyName: strategy.name,
            symbol,
            action: 'SELL',
            reason: `MACD Histogram turned negative (${histCur.toFixed(2)})`,
            price,
            executed: false,
          };
        }
      }
      break;
    }

    case 'custom': {
      if (strategy.customRules && strategy.customRules.length > 0) {
        for (const rule of strategy.customRules) {
          const triggered = evaluateCustomRule(rule, price, curInd, prevInd, cone);
          if (triggered) {
            return {
              id: 'sig-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
              timestamp: Date.now(),
              strategyId: strategy.id,
              strategyName: strategy.name,
              symbol,
              action: rule.action,
              reason: `Custom rule condition met: ${rule.indicatorA} ${rule.operator} ${rule.indicatorB}`,
              price,
              executed: false,
            };
          }
        }
      }
      break;
    }
  }

  return null;
}

function evaluateCustomRule(
  rule: CustomRule,
  price: number,
  curInd: IndicatorValues,
  prevInd: IndicatorValues,
  cone: PredictionCone
): boolean {
  const getVal = (target: string): number | undefined => {
    switch (target) {
      case 'rsi': return curInd.rsi;
      case 'price': return price;
      case 'ema9': return curInd.ema9;
      case 'ema21': return curInd.ema21;
      case 'ema50': return curInd.ema50;
      case 'bbUpper': return curInd.bbUpper;
      case 'bbLower': return curInd.bbLower;
      case 'macdHist': return curInd.macdHist;
      case 'predictedDrift': return cone.projectedReturnPct;
      case 'value': return rule.staticValue;
      default: return undefined;
    }
  };

  const valA = getVal(rule.indicatorA);
  const valB = getVal(rule.indicatorB);

  if (valA === undefined || valB === undefined) return false;

  switch (rule.operator) {
    case '>': return valA > valB;
    case '<': return valA < valB;
    case 'crosses_above': return valA > valB;
    case 'crosses_below': return valA < valB;
    default: return false;
  }
}
