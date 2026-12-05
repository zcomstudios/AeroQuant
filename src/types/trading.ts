export type Timeframe = '1s' | '1m' | '5m' | '15m' | '1h' | '4h' | '1D';

export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CryptoPair {
  id: string;
  symbol: string;
  base: string;
  quote: string;
  name: string;
  price: number;
  change24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  precision: number;
  tickSize: number;
}

export interface IndicatorValues {
  ema9?: number;
  ema21?: number;
  ema50?: number;
  ema200?: number;
  sma20?: number;
  vwap?: number;
  bbUpper?: number;
  bbMiddle?: number;
  bbLower?: number;
  rsi?: number;
  macdLine?: number;
  macdSignal?: number;
  macdHist?: number;
  atr?: number;
  supertrend?: number;
  supertrendDir?: 'up' | 'down';
}

export type PredictionModelType = 'momentum_drift' | 'monte_carlo' | 'mean_reversion' | 'volatility_breakout';

export interface PredictionPoint {
  timestamp: number;
  price: number;
}

export interface HistoricalPredictionPoint {
  timestamp: number;
  actualPrice: number;
  predictedPrice: number;
  delta: number;
  deltaPct: number;
  direction: 'UP' | 'DOWN';
  candleIndex: number;
}

export interface PredictionDeltaPoint {
  timestamp: number;
  candleIndex: number;
  actualClose: number;
  predictedPrice: number;
  delta: number;
  deltaPct: number;
  direction: 'UP' | 'DOWN';
}

export interface PredictionCone {
  stitchingAnchor: Candle;
  horizonCandles: number;
  modelType: PredictionModelType;
  expectedPath: PredictionPoint[];      // Dashed vivid blue line (#2979ff)
  upperBand95: PredictionPoint[];       // Expanding error margin 95% CI
  lowerBand95: PredictionPoint[];       // Expanding error margin 95% CI
  upperBand70: PredictionPoint[];       // Inner error margin 70% CI
  lowerBand70: PredictionPoint[];       // Inner error margin 70% CI
  bullPath: PredictionPoint[];          // Dashed neon green path (#00e676)
  bearPath: PredictionPoint[];          // Dashed neon red path (#ff1744)
  monteCarloPaths: PredictionPoint[][]; // Array of simulated random walks
  historicalPredictions: HistoricalPredictionPoint[]; // Past overlapping predicted vs actual points
  confidenceScore: number;              // 0 to 100
  trendDirection: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  projectedReturnPct: number;
  volatilityEstimate: number;
}

export type StrategyType = 
  | 'ema_cross' 
  | 'rsi_reversal' 
  | 'bollinger_squeeze' 
  | 'macd_momentum' 
  | 'ai_cone_forecast' 
  | 'custom';

export interface StrategyRiskConfig {
  stopLossPct: number;       // e.g. 1.5%
  takeProfitPct: number;     // e.g. 3.0%
  trailingStopPct?: number;
  positionSizePct: number;   // e.g. 20% of balance
  leverage: number;          // 1x to 10x
}

export interface CustomRule {
  id: string;
  indicatorA: 'rsi' | 'price' | 'ema9' | 'ema21' | 'macdHist' | 'predictedDrift';
  operator: '>' | '<' | 'crosses_above' | 'crosses_below';
  indicatorB: 'value' | 'rsi' | 'price' | 'ema21' | 'ema50' | 'bbUpper' | 'bbLower';
  staticValue?: number;
  action: 'BUY' | 'SELL';
}

export interface AlgorithmicStrategy {
  id: string;
  name: string;
  description: string;
  type: StrategyType;
  enabled: boolean;
  timeframe: Timeframe;
  risk: StrategyRiskConfig;
  customRules?: CustomRule[];
  params: Record<string, number | boolean | string>;
  stats: {
    totalTrades: number;
    winningTrades: number;
    totalPnL: number;
    winRate: number;
    profitFactor: number;
    lastTriggeredAt?: number;
    lastAction?: 'BUY' | 'SELL' | 'HOLD';
  };
}

export interface Order {
  id: string;
  timestamp: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT' | 'STOP_LOSS' | 'TAKE_PROFIT';
  price: number;
  amount: number;
  notional: number;
  status: 'PENDING' | 'FILLED' | 'CANCELLED';
  strategyId?: string;
  strategyName?: string;
}

export interface Position {
  id: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  currentPrice: number;
  size: number;
  notional: number;
  leverage: number;
  margin: number;
  liquidationPrice: number;
  unrealizedPnL: number;
  unrealizedPnLPct: number;
  stopLoss?: number;
  takeProfit?: number;
  openedAt: number;
  strategyId?: string;
  strategyName?: string;
}

export interface TradeHistoryItem {
  id: string;
  timestamp: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  orderType: string;
  entryPrice: number;
  exitPrice: number;
  size: number;
  pnl: number;
  pnlPct: number;
  fee: number;
  strategyName: string;
  durationSeconds: number;
  reason: string;
}

export interface BotSignalEvent {
  id: string;
  timestamp: number;
  strategyId: string;
  strategyName: string;
  symbol: string;
  action: 'BUY' | 'SELL' | 'EXIT' | 'ALERT';
  reason: string;
  price: number;
  executed: boolean;
  orderId?: string;
}

export interface OrderBookItem {
  price: number;
  size: number;
  total: number;
}

export interface OrderBookData {
  bids: OrderBookItem[];
  asks: OrderBookItem[];
  spread: number;
  spreadPct: number;
}

export interface ChartSettings {
  showEma9: boolean;
  showEma21: boolean;
  showEma50: boolean;
  showEma200: boolean;
  showSma20: boolean;
  showVwap: boolean;
  showBollingerBands: boolean;
  showSupertrend: boolean;
  showVolume: boolean;
  showConeOfUncertainty: boolean;
  showMedianTrendPath: boolean;
  showBullBearScenarios: boolean;
  showMonteCarloFan: boolean;
  showPredictedOverlapMarkers: boolean;      // Toggles visual markers for predicted values overlapping with actual values
  showPredictionDeltaDottedLines: boolean;   // Toggles dotted vertical lines (orange/cyan) for difference between actual & predicted
  showGridLines: boolean;                   // Toggles coordinate grid lines
  candleStyle: 'filled' | 'hollow' | 'bars'; // Chart appearance style
  subChart: 'rsi' | 'macd' | 'atr' | 'none';
  horizonLength: number; // e.g. 30 candles
  predictionModel: PredictionModelType;
}

export type MarketDataMode = 'simulated' | 'live';
export type LiveFeedStatus = 'idle' | 'connecting' | 'connected' | 'error';

export type DrawingToolType =
  | 'select'
  | 'trendline'
  | 'hline'
  | 'fib'
  | 'zone'
  | 'channel';

export interface DrawingPoint {
  timestamp: number;
  price: number;
}

export interface ChartDrawing {
  id: string;
  tool: Exclude<DrawingToolType, 'select'>;
  source: 'manual' | 'ai';
  points: [DrawingPoint, DrawingPoint];
  channelOffset?: number; // Price offset for parallel channel
  color: string;
  label?: string;
  reason?: string;
  sentiment?: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
}

export interface AiDrawingAnalysis {
  bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | string;
  summary: string;
  drawings: ChartDrawing[];
}

export interface PaperTradingConfig {
  initialCapital: number;
  currentCash: number;
  simulatedSlippagePct: number; // e.g. 0.04%
  simulatedFeeRatePct: number;  // e.g. 0.04%
  simulatedLatencyMs: number;   // e.g. 60ms
  enableRealisticFills: boolean;
  paperMode: 'INTERNAL_SANDBOX' | 'EXCHANGE_TESTNET';
  testnetExchange: 'BINANCE_TESTNET' | 'BYBIT_TESTNET' | 'SIMULATOR';
}
