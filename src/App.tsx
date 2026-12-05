import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  AlgorithmicStrategy,
  BotSignalEvent,
  Candle,
  ChartDrawing,
  ChartSettings,
  CryptoPair,
  LiveFeedStatus,
  MarketDataMode,
  Order,
  OrderBookData,
  PaperTradingConfig,
  Position,
  PredictionCone,
  Timeframe,
  TradeHistoryItem,
} from './types/trading';
import {
  SUPPORTED_PAIRS,
  generateHistoricalCandles,
  generateOrderBook,
} from './utils/marketSimulator';
import { calculateAllIndicators } from './utils/indicators';
import {
  generatePredictiveCone,
  getTimeframeIntervalMs,
} from './utils/predictiveModel';
import {
  DEFAULT_STRATEGIES,
  evaluateStrategySignal,
} from './utils/strategyEngine';
import { CandlestickChart } from './components/CandlestickChart';
import { OrderBookDepth } from './components/OrderBookDepth';
import { OrderEntryPanel } from './components/OrderEntryPanel';
import { StrategyBotPanel } from './components/StrategyBotPanel';
import { BottomTerminalTabs } from './components/BottomTerminalTabs';
import { TerminalHeader } from './components/TerminalHeader';
import { PaperMoneyModal } from './components/PaperMoneyModal';
import { calculatePredictionDeltas } from './utils/predictionDeltaEngine';
import {
  fetchLiveKlines,
  fetchLiveOrderBook,
  fetchLiveTicker,
  requestAiChartDrawings,
} from './utils/liveMarketFeed';

export default function App() {
  // Selected Pair & Pairs state
  const [pairs, setPairs] = useState<CryptoPair[]>(SUPPORTED_PAIRS);
  const [selectedPair, setSelectedPair] = useState<CryptoPair>(SUPPORTED_PAIRS[0]);
  const [timeframe, setTimeframe] = useState<Timeframe>('1m');

  // Multi-pair Candles Storage: Record<`${pairId}_${timeframe}`, Candle[]>
  const [candleStore, setCandleStore] = useState<Record<string, Candle[]>>({});

  // Active view: 'terminal' or 'bot_lab'
  const [activeView, setActiveView] = useState<'terminal' | 'bot_lab'>('terminal');

  // Market Data Mode: 'simulated' (local tick engine) or 'live' (real-time public exchange feeds)
  const [marketMode, setMarketMode] = useState<MarketDataMode>('simulated');
  const [liveFeedStatus, setLiveFeedStatus] = useState<LiveFeedStatus>('idle');
  const [liveFeedSource, setLiveFeedSource] = useState<string | null>(null);
  const [liveFeedError, setLiveFeedError] = useState<string | null>(null);
  const [liveOrderBook, setLiveOrderBook] = useState<OrderBookData | null>(null);

  // Manual & AI-assisted Chart Drawings keyed by `${pairId}_${timeframe}`
  const [drawingsStore, setDrawingsStore] = useState<Record<string, ChartDrawing[]>>(() => {
    try {
      const saved = localStorage.getItem('aeroquant_chart_drawings');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  // AI Auto-Draw Assist State
  const [aiAssistEnabled, setAiAssistEnabled] = useState<boolean>(false);
  const [aiAssistLoading, setAiAssistLoading] = useState<boolean>(false);
  const [aiAssistError, setAiAssistError] = useState<string | null>(null);
  const [aiSummaryStore, setAiSummaryStore] = useState<Record<string, { bias: string; summary: string }>>({});

  // Chart configuration (clean, low-clutter prediction defaults; all layers toggleable in Indicators menu)
  const [chartSettings, setChartSettings] = useState<ChartSettings>({
    showEma9: true,
    showEma21: true,
    showEma50: false,
    showEma200: false,
    showSma20: false,
    showVwap: false,
    showBollingerBands: false,
    showSupertrend: false,
    showVolume: true,
    showConeOfUncertainty: true,
    showMedianTrendPath: true,
    showBullBearScenarios: false,
    showMonteCarloFan: false,
    showPredictedOverlapMarkers: false,
    showPredictionDeltaDottedLines: false,
    showGridLines: true,
    candleStyle: 'filled',
    subChart: 'rsi',
    horizonLength: 25,
    predictionModel: 'momentum_drift',
  });

  // Paper Trading & Simulation Config State
  const [paperConfig, setPaperConfig] = useState<PaperTradingConfig>(() => {
    try {
      const saved = localStorage.getItem('aeroquant_paper_config');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      initialCapital: 10000,
      currentCash: 10000,
      simulatedSlippagePct: 0.04,
      simulatedFeeRatePct: 0.04,
      simulatedLatencyMs: 60,
      enableRealisticFills: true,
      paperMode: 'INTERNAL_SANDBOX',
      testnetExchange: 'SIMULATOR',
    };
  });

  const [isPaperModalOpen, setIsPaperModalOpen] = useState<boolean>(false);

  // Account & Portfolio State (Loaded from localStorage if available)
  const [availableCash, setAvailableCash] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('aeroquant_paper_cash');
      if (saved) return Number(saved);
    } catch (e) {}
    return 10000;
  });

  const [positions, setPositions] = useState<Position[]>(() => {
    try {
      const saved = localStorage.getItem('aeroquant_paper_positions');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  const [orders, setOrders] = useState<Order[]>([]);
  const [tradeHistory, setTradeHistory] = useState<TradeHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('aeroquant_paper_history');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });
  const [signalLog, setSignalLog] = useState<BotSignalEvent[]>([]);

  // Persist paper trading state
  useEffect(() => {
    try {
      localStorage.setItem('aeroquant_paper_cash', String(availableCash));
      localStorage.setItem('aeroquant_paper_positions', JSON.stringify(positions));
      localStorage.setItem('aeroquant_paper_history', JSON.stringify(tradeHistory));
      localStorage.setItem('aeroquant_paper_config', JSON.stringify(paperConfig));
    } catch (e) {}
  }, [availableCash, positions, tradeHistory, paperConfig]);

  // Faucet deposit helper
  const handleAddFunds = useCallback((amount: number) => {
    setAvailableCash(c => c + amount);
  }, []);

  // Reset Paper Sandbox helper
  const handleResetPaperAccount = useCallback((baseline: number) => {
    setAvailableCash(baseline);
    setPositions([]);
    setOrders([]);
    setTradeHistory([]);
    setSignalLog([]);
    setPaperConfig(prev => ({
      ...prev,
      initialCapital: baseline,
      currentCash: baseline,
    }));
  }, []);

  // Algorithmic Strategy Engine State
  const [autoTradeEnabled, setAutoTradeEnabled] = useState<boolean>(true);
  const [strategies, setStrategies] = useState<AlgorithmicStrategy[]>(DEFAULT_STRATEGIES);

  // Audio / notification throttle ref to avoid spamming
  const lastSignalTimeRef = useRef<Record<string, number>>({});

  // Persist manual drawings across reloads
  useEffect(() => {
    try {
      const manualOnly: Record<string, ChartDrawing[]> = {};
      for (const [k, list] of Object.entries(drawingsStore)) {
        const filtered = list.filter(d => d.source === 'manual');
        if (filtered.length > 0) manualOnly[k] = filtered;
      }
      localStorage.setItem('aeroquant_chart_drawings', JSON.stringify(manualOnly));
    } catch {}
  }, [drawingsStore]);

  // Separate cache keys for live vs simulated candles so switching modes never corrupts price scales
  const currentKey = `${marketMode}_${selectedPair.id}_${timeframe}`;
  const drawingKey = `${selectedPair.id}_${timeframe}`;

  // Ensure currentCandles is available immediately upon timeframe or pair switch
  const currentCandles = useMemo(() => {
    if (candleStore[currentKey] && candleStore[currentKey].length > 0) {
      return candleStore[currentKey];
    }
    if (marketMode === 'live') {
      // Wait for real exchange klines while keeping simulated candles off the live cache
      return candleStore[`simulated_${selectedPair.id}_${timeframe}`] || [];
    }
    return generateHistoricalCandles(selectedPair.price, timeframe, 110);
  }, [candleStore, currentKey, marketMode, selectedPair.id, selectedPair.price, timeframe]);

  // Sync simulated candles to store if not present
  useEffect(() => {
    if (marketMode === 'simulated' && !candleStore[currentKey] && currentCandles.length > 0) {
      setCandleStore(prev => ({
        ...prev,
        [currentKey]: currentCandles,
      }));
    }
  }, [marketMode, currentKey, candleStore, currentCandles]);

  // Real-Time Exchange Feed Polling when Live mode is active
  useEffect(() => {
    if (marketMode !== 'live') {
      setLiveFeedStatus('idle');
      setLiveFeedError(null);
      setLiveOrderBook(null);
      return;
    }

    let cancelled = false;
    setLiveFeedStatus('connecting');
    setLiveFeedError(null);

    const loadInitial = async () => {
      try {
        const [klineRes, tickerRes] = await Promise.all([
          fetchLiveKlines(selectedPair.id, timeframe, 110),
          fetchLiveTicker(selectedPair.id),
        ]);
        if (cancelled) return;

        setLiveFeedSource(klineRes.source || tickerRes.source);
        setLiveFeedStatus('connected');
        setLiveFeedError(null);

        setCandleStore(prev => ({
          ...prev,
          [currentKey]: klineRes.candles,
        }));

        const latestClose = klineRes.candles[klineRes.candles.length - 1]?.close ?? tickerRes.price;
        setSelectedPair(prev =>
          prev.id === selectedPair.id
            ? {
                ...prev,
                price: tickerRes.price || latestClose,
                change24h: tickerRes.change24h,
                high24h: tickerRes.high24h,
                low24h: tickerRes.low24h,
                volume24h: tickerRes.volume24h,
              }
            : prev
        );
        setPairs(prev =>
          prev.map(p =>
            p.id === selectedPair.id
              ? {
                  ...p,
                  price: tickerRes.price || latestClose,
                  change24h: tickerRes.change24h,
                  high24h: tickerRes.high24h,
                  low24h: tickerRes.low24h,
                  volume24h: tickerRes.volume24h,
                }
              : p
          )
        );
      } catch (err) {
        if (cancelled) return;
        setLiveFeedStatus('error');
        setLiveFeedError(err instanceof Error ? err.message : 'Unable to load live feed.');
      }

      try {
        const depth = await fetchLiveOrderBook(selectedPair.id);
        if (!cancelled) setLiveOrderBook(depth);
      } catch {
        // Order book poll is secondary; keep last snapshot
      }
    };

    loadInitial();

    // Fast ticker + active candle refresh every 2.5s
    const tickerInterval = setInterval(async () => {
      try {
        const tickerRes = await fetchLiveTicker(selectedPair.id);
        if (cancelled) return;
        setLiveFeedStatus('connected');
        setLiveFeedSource(prev => prev || tickerRes.source);
        setLiveFeedError(null);

        setSelectedPair(prev =>
          prev.id === selectedPair.id
            ? {
                ...prev,
                price: tickerRes.price,
                change24h: tickerRes.change24h,
                high24h: tickerRes.high24h,
                low24h: tickerRes.low24h,
                volume24h: tickerRes.volume24h,
              }
            : prev
        );

        setCandleStore(prevStore => {
          const candles = prevStore[currentKey];
          if (!candles || candles.length === 0) return prevStore;
          const last = candles[candles.length - 1];
          const stepMs = getTimeframeIntervalMs(timeframe);
          const now = Date.now();
          const px = tickerRes.price;
          if (now - last.timestamp >= stepMs) {
            const qNow = Math.floor(now / stepMs) * stepMs;
            return {
              ...prevStore,
              [currentKey]: [
                ...candles.slice(-140),
                {
                  timestamp: qNow,
                  open: last.close,
                  high: Math.max(last.close, px),
                  low: Math.min(last.close, px),
                  close: px,
                  volume: 0,
                },
              ],
            };
          }
          return {
            ...prevStore,
            [currentKey]: [
              ...candles.slice(0, -1),
              {
                ...last,
                high: Math.max(last.high, px),
                low: Math.min(last.low, px),
                close: px,
              },
            ],
          };
        });
      } catch (err) {
        if (!cancelled) {
          setLiveFeedError(err instanceof Error ? err.message : 'Live ticker update failed.');
        }
      }
    }, 2500);

    // Order book + full candle sync every 6s / 20s
    const depthInterval = setInterval(async () => {
      try {
        const depth = await fetchLiveOrderBook(selectedPair.id);
        if (!cancelled) setLiveOrderBook(depth);
      } catch {}
    }, 5000);

    const klineResyncInterval = setInterval(async () => {
      try {
        const klineRes = await fetchLiveKlines(selectedPair.id, timeframe, 110);
        if (!cancelled) {
          setCandleStore(prev => ({
            ...prev,
            [currentKey]: klineRes.candles,
          }));
        }
      } catch {}
    }, 20000);

    return () => {
      cancelled = true;
      clearInterval(tickerInterval);
      clearInterval(depthInterval);
      clearInterval(klineResyncInterval);
    };
  }, [marketMode, selectedPair.id, timeframe, currentKey]);

  // Drawing Handlers
  const currentDrawings = drawingsStore[drawingKey] || [];

  const handleAddDrawing = useCallback(
    (drawing: ChartDrawing) => {
      setDrawingsStore(prev => ({
        ...prev,
        [drawingKey]: [...(prev[drawingKey] || []), drawing],
      }));
    },
    [drawingKey]
  );

  const handleDeleteDrawing = useCallback(
    (id: string) => {
      setDrawingsStore(prev => ({
        ...prev,
        [drawingKey]: (prev[drawingKey] || []).filter(d => d.id !== id),
      }));
    },
    [drawingKey]
  );

  const handleClearDrawings = useCallback(
    (scope: 'manual' | 'ai' | 'all') => {
      setDrawingsStore(prev => {
        const list = prev[drawingKey] || [];
        const next =
          scope === 'all'
            ? []
            : list.filter(d => d.source !== scope);
        return { ...prev, [drawingKey]: next };
      });
    },
    [drawingKey]
  );

  // Keep latest candles in a ref so AI Draw callbacks don't re-create on every tick
  const currentCandlesRef = useRef<Candle[]>(currentCandles);
  currentCandlesRef.current = currentCandles;
  const aiAbortRef = useRef<AbortController | null>(null);
  const aiRequestIdRef = useRef<number>(0);

  // Trigger Gemini AI Auto-Drawing on the active pair & timeframe
  const runAiDrawingAnalysis = useCallback(async () => {
    const snapshotCandles = currentCandlesRef.current;
    if (snapshotCandles.length < 15) return;

    // Abort any previous in-flight request so stale responses never pop up later
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    const reqId = ++aiRequestIdRef.current;
    const targetDrawingKey = drawingKey;

    setAiAssistLoading(true);
    setAiAssistError(null);
    try {
      const result = await requestAiChartDrawings({
        symbol: selectedPair.symbol,
        timeframe,
        candles: snapshotCandles,
        requestedTools: ['trendline', 'hline', 'fib', 'zone'],
        signal: controller.signal,
      });
      if (aiRequestIdRef.current !== reqId) return;
      setDrawingsStore(prev => {
        const existingManual = (prev[targetDrawingKey] || []).filter(d => d.source === 'manual');
        return {
          ...prev,
          [targetDrawingKey]: [...existingManual, ...result.drawings],
        };
      });
      setAiSummaryStore(prev => ({
        ...prev,
        [targetDrawingKey]: { bias: result.bias, summary: result.summary },
      }));
    } catch (err) {
      if (controller.signal.aborted || aiRequestIdRef.current !== reqId) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setAiAssistError(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      if (aiRequestIdRef.current === reqId) {
        setAiAssistLoading(false);
      }
    }
  }, [selectedPair.symbol, timeframe, drawingKey]);

  const handleToggleAiAssist = useCallback(() => {
    setAiAssistEnabled(prev => {
      const next = !prev;
      if (!next) {
        aiAbortRef.current?.abort();
        aiAbortRef.current = null;
        aiRequestIdRef.current++;
        setAiAssistLoading(false);
        setAiAssistError(null);
      }
      return next;
    });
  }, []);

  // Abort any pending AI request on unmount
  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  // Auto-run AI analysis when toggled ON or when switching to a pair/timeframe without AI drawings yet
  const aiLastKeyRef = useRef<string | null>(null);
  const hasEnoughCandles = currentCandles.length >= 15;
  const hasAiForCurrentKey = (drawingsStore[drawingKey] || []).some(d => d.source === 'ai');
  useEffect(() => {
    if (!aiAssistEnabled) {
      aiLastKeyRef.current = null;
      return;
    }
    if (!hasEnoughCandles) return;
    if (!hasAiForCurrentKey && aiLastKeyRef.current !== currentKey) {
      aiLastKeyRef.current = currentKey;
      runAiDrawingAnalysis();
    }
  }, [aiAssistEnabled, currentKey, hasEnoughCandles, hasAiForCurrentKey, runAiDrawingAnalysis]);

  // Generate Predictive Cone of Uncertainty
  // Adheres to Stitching Anchor (index 0 = current candle close) and expanding margin
  const predictionCone: PredictionCone = useMemo(() => {
    return generatePredictiveCone(
      currentCandles,
      timeframe,
      chartSettings.horizonLength,
      chartSettings.predictionModel
    );
  }, [currentCandles, timeframe, chartSettings.horizonLength, chartSettings.predictionModel]);

  // Calculate prediction delta array in main loop for CandlestickChart
  const predictionDeltas = useMemo(() => {
    const indicators = calculateAllIndicators(currentCandles);
    return calculatePredictionDeltas(
      currentCandles,
      indicators,
      chartSettings.predictionModel,
      32
    );
  }, [currentCandles, chartSettings.predictionModel]);

  // Order Book Data (uses live exchange depth in Live mode when available)
  const orderBook: OrderBookData = useMemo(() => {
    if (marketMode === 'live' && liveOrderBook) {
      return liveOrderBook;
    }
    return generateOrderBook(selectedPair.price, selectedPair.precision);
  }, [marketMode, liveOrderBook, selectedPair.price, selectedPair.precision]);

  // Order Execution helper with Simulated Slippage & Commission
  const executeOrder = useCallback(
    (params: {
      side: 'BUY' | 'SELL';
      type: 'MARKET' | 'LIMIT';
      price: number;
      amount: number;
      leverage: number;
      stopLossPct?: number;
      takeProfitPct?: number;
      strategyId?: string;
      strategyName?: string;
    }) => {
      // Apply realistic simulated slippage
      const slippageMult =
        params.side === 'BUY'
          ? 1 + (paperConfig.simulatedSlippagePct / 100)
          : 1 - (paperConfig.simulatedSlippagePct / 100);
      const fillPrice = +(params.price * slippageMult).toFixed(selectedPair.precision);

      const notional = params.amount * fillPrice;
      const margin = notional / params.leverage;
      const fee = +(notional * (paperConfig.simulatedFeeRatePct / 100)).toFixed(2);
      const totalCashRequired = margin + fee;

      if (totalCashRequired > availableCash) {
        return; // Insufficient margin
      }

      // Deduct margin + fee
      setAvailableCash(prev => Math.max(0, prev - totalCashRequired));

      const isLong = params.side === 'BUY';
      const maintenanceMargin = 0.01;
      const liqDeltaPct = 1 / params.leverage - maintenanceMargin;
      const liquidationPrice = isLong
        ? Math.max(0, fillPrice * (1 - liqDeltaPct))
        : fillPrice * (1 + liqDeltaPct);

      const stopLoss = params.stopLossPct
        ? isLong
          ? fillPrice * (1 - params.stopLossPct / 100)
          : fillPrice * (1 + params.stopLossPct / 100)
        : undefined;

      const takeProfit = params.takeProfitPct
        ? isLong
          ? fillPrice * (1 + params.takeProfitPct / 100)
          : fillPrice * (1 - params.takeProfitPct / 100)
        : undefined;

      const newPosition: Position = {
        id: 'pos-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        symbol: selectedPair.symbol,
        side: isLong ? 'LONG' : 'SHORT',
        entryPrice: fillPrice,
        currentPrice: fillPrice,
        size: params.amount,
        notional,
        leverage: params.leverage,
        margin,
        liquidationPrice,
        unrealizedPnL: 0,
        unrealizedPnLPct: 0,
        stopLoss,
        takeProfit,
        openedAt: Date.now(),
        strategyId: params.strategyId,
        strategyName: params.strategyName || 'Manual Entry',
      };

      setPositions(prev => [newPosition, ...prev]);
    },
    [availableCash, paperConfig.simulatedFeeRatePct, paperConfig.simulatedSlippagePct, selectedPair.precision, selectedPair.symbol]
  );

  // Close Position
  const closePosition = useCallback((positionId: string, exitReason: string = 'Manual Close') => {
    setPositions(prev => {
      const pos = prev.find(p => p.id === positionId);
      if (!pos) return prev;

      const pnl = pos.unrealizedPnL;
      const pnlPct = pos.unrealizedPnLPct;
      const returnedCash = pos.margin + pnl;

      setAvailableCash(cash => Math.max(0, cash + returnedCash));

      const historyItem: TradeHistoryItem = {
        id: 'hist-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        timestamp: Date.now(),
        symbol: pos.symbol,
        side: pos.side === 'LONG' ? 'BUY' : 'SELL',
        orderType: 'MARKET',
        entryPrice: pos.entryPrice,
        exitPrice: pos.currentPrice,
        size: pos.size,
        pnl,
        pnlPct,
        fee: +(pos.notional * 0.0004).toFixed(2),
        strategyName: pos.strategyName || 'Manual',
        durationSeconds: Math.floor((Date.now() - pos.openedAt) / 1000),
        reason: exitReason,
      };

      setTradeHistory(hist => [historyItem, ...hist]);

      // Update strategy stats if position was opened by an algorithmic strategy
      if (pos.strategyId) {
        setStrategies(strats =>
          strats.map(s => {
            if (s.id === pos.strategyId) {
              const isWin = pnl > 0;
              const newTotal = s.stats.totalTrades + 1;
              const newWins = s.stats.winningTrades + (isWin ? 1 : 0);
              const newPnL = s.stats.totalPnL + pnl;
              return {
                ...s,
                stats: {
                  ...s.stats,
                  totalTrades: newTotal,
                  winningTrades: newWins,
                  totalPnL: +newPnL.toFixed(2),
                  winRate: +( (newWins / newTotal) * 100 ).toFixed(1),
                  profitFactor: +(s.stats.profitFactor + (isWin ? 0.05 : -0.04)).toFixed(2),
                  lastAction: pos.side === 'LONG' ? 'BUY' : 'SELL',
                },
              };
            }
            return s;
          })
        );
      }

      return prev.filter(p => p.id !== positionId);
    });
  }, []);

  // Cancel order
  const cancelOrder = useCallback((orderId: string) => {
    setOrders(prev => prev.filter(o => o.id !== orderId));
  }, []);

  // Real-Time Market Simulation & Strategy Evaluation Loop
  useEffect(() => {
    const interval = setInterval(() => {
      // 1 & 2. Only synthesize random ticks/candles in Simulated mode; Live mode streams from exchanges
      if (marketMode === 'simulated') {
        setPairs(prevPairs =>
          prevPairs.map(p => {
            const isSelected = p.id === selectedPair.id;
            const vol = p.price * 0.0008;
            const tickNoise = (Math.random() - 0.495) * vol;
            const newPrice = Math.max(0.0001, +(p.price + tickNoise).toFixed(p.precision));
            const changeDelta = ((newPrice - p.price) / p.price) * 100;

            if (isSelected) {
              setSelectedPair(current => ({
                ...current,
                price: newPrice,
                change24h: +(current.change24h + changeDelta * 0.1).toFixed(2),
                high24h: Math.max(current.high24h, newPrice),
                low24h: Math.min(current.low24h, newPrice),
              }));
            }

            return {
              ...p,
              price: newPrice,
              change24h: +(p.change24h + changeDelta * 0.1).toFixed(2),
              high24h: Math.max(p.high24h, newPrice),
              low24h: Math.min(p.low24h, newPrice),
            };
          })
        );

        setCandleStore(prevStore => {
          const candles = prevStore[currentKey];
          if (!candles || candles.length === 0) return prevStore;

          const last = candles[candles.length - 1];
          const stepMs = getTimeframeIntervalMs(timeframe);
          const now = Date.now();
          const currentPrice = selectedPair.price;

          if (now - last.timestamp >= stepMs) {
            const quantizedNow = Math.floor(now / stepMs) * stepMs;
            const newCandle: Candle = {
              timestamp: quantizedNow,
              open: last.close,
              high: Math.max(last.close, currentPrice),
              low: Math.min(last.close, currentPrice),
              close: currentPrice,
              volume: Math.floor(Math.random() * 500 + 100),
            };
            return {
              ...prevStore,
              [currentKey]: [...candles.slice(-140), newCandle],
            };
          } else {
            const updatedLast: Candle = {
              ...last,
              high: Math.max(last.high, currentPrice),
              low: Math.min(last.low, currentPrice),
              close: currentPrice,
              volume: last.volume + Math.floor(Math.random() * 4 + 1),
            };
            return {
              ...prevStore,
              [currentKey]: [...candles.slice(0, -1), updatedLast],
            };
          }
        });
      }

      // 3. Mark Position PnL and Check TP / SL Triggers
      setPositions(prevPositions => {
        const updatedPositions: Position[] = [];

        for (const pos of prevPositions) {
          if (pos.symbol === selectedPair.symbol) {
            const mark = selectedPair.price;
            const isLong = pos.side === 'LONG';
            const priceDiff = isLong ? mark - pos.entryPrice : pos.entryPrice - mark;
            const unrealizedPnL = +(priceDiff * pos.size).toFixed(2);
            const unrealizedPnLPct = +((priceDiff / pos.entryPrice) * pos.leverage * 100).toFixed(2);

            // Check Take Profit
            if (pos.takeProfit && ((isLong && mark >= pos.takeProfit) || (!isLong && mark <= pos.takeProfit))) {
              closePosition(pos.id, 'Take Profit Triggered');
              continue;
            }

            // Check Stop Loss
            if (pos.stopLoss && ((isLong && mark <= pos.stopLoss) || (!isLong && mark >= pos.stopLoss))) {
              closePosition(pos.id, 'Stop Loss Triggered');
              continue;
            }

            // Check Liquidation
            if ((isLong && mark <= pos.liquidationPrice) || (!isLong && mark >= pos.liquidationPrice)) {
              closePosition(pos.id, 'Liquidation Reached');
              continue;
            }

            updatedPositions.push({
              ...pos,
              currentPrice: mark,
              unrealizedPnL,
              unrealizedPnLPct,
            });
          } else {
            updatedPositions.push(pos);
          }
        }

        return updatedPositions;
      });

      // 4. Algorithmic Strategy Evaluation
      if (autoTradeEnabled && currentCandles.length > 20) {
        const indicators = calculateAllIndicators(currentCandles);

        for (const strat of strategies) {
          if (!strat.enabled) continue;

          // Throttle signals per strategy (minimum 8 seconds between signals)
          const lastFired = lastSignalTimeRef.current[strat.id] || 0;
          if (Date.now() - lastFired < 8000) continue;

          const signal = evaluateStrategySignal(
            strat,
            currentCandles,
            indicators,
            predictionCone,
            selectedPair.symbol
          );

          if (signal) {
            lastSignalTimeRef.current[strat.id] = Date.now();

            // Check if we already have an open position in the same direction for this strategy
            const existingPos = positions.find(p => p.strategyId === strat.id);

            if (!existingPos) {
              signal.executed = true;
              setSignalLog(log => [signal, ...log.slice(0, 40)]);

              // Execute Automated Trade
              const side = signal.action === 'BUY' ? 'BUY' : 'SELL';
              const targetSizePct = strat.risk.positionSizePct / 100;
              const margin = Math.min(availableCash * 0.9, availableCash * targetSizePct);

              if (margin > 50) {
                const notional = margin * strat.risk.leverage;
                const coinAmount = notional / selectedPair.price;

                executeOrder({
                  side,
                  type: 'MARKET',
                  price: selectedPair.price,
                  amount: coinAmount,
                  leverage: strat.risk.leverage,
                  stopLossPct: strat.risk.stopLossPct,
                  takeProfitPct: strat.risk.takeProfitPct,
                  strategyId: strat.id,
                  strategyName: strat.name,
                });
              }
            } else {
              // Existing position exists, log signal as alert
              signal.executed = false;
              setSignalLog(log => [signal, ...log.slice(0, 40)]);
            }
          }
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [
    marketMode,
    selectedPair,
    currentKey,
    timeframe,
    currentCandles,
    positions,
    autoTradeEnabled,
    strategies,
    predictionCone,
    availableCash,
    closePosition,
    executeOrder,
  ]);

  // Market Shock Injector
  const handleTriggerShock = (type: 'bull_surge' | 'flash_dip' | 'volatility_spike') => {
    let multiplier = 1;
    if (type === 'bull_surge') multiplier = 1.028;
    else if (type === 'flash_dip') multiplier = 0.968;
    else if (type === 'volatility_spike') multiplier = Math.random() > 0.5 ? 1.035 : 0.965;

    const newPrice = +(selectedPair.price * multiplier).toFixed(selectedPair.precision);

    setSelectedPair(prev => ({
      ...prev,
      price: newPrice,
      change24h: +(prev.change24h + (multiplier - 1) * 100).toFixed(2),
    }));

    // Update active candle with new high/low
    setCandleStore(prevStore => {
      const candles = prevStore[currentKey];
      if (!candles || candles.length === 0) return prevStore;
      const last = candles[candles.length - 1];
      const updatedLast: Candle = {
        ...last,
        high: Math.max(last.high, newPrice),
        low: Math.min(last.low, newPrice),
        close: newPrice,
        volume: last.volume + 5000,
      };
      return {
        ...prevStore,
        [currentKey]: [...candles.slice(0, -1), updatedLast],
      };
    });
  };

  // Portfolio Equity Calculation
  const totalMarginLocked = positions.reduce((acc, p) => acc + p.margin, 0);
  const totalUnrealizedPnL = positions.reduce((acc, p) => acc + p.unrealizedPnL, 0);
  const totalEquity = availableCash + totalMarginLocked + totalUnrealizedPnL;

  return (
    <div className="flex flex-col h-screen w-screen bg-[#070a12] text-slate-100 overflow-hidden font-sans">
      {/* 1. Header Toolbar */}
      <TerminalHeader
        currentPair={selectedPair}
        allPairs={pairs}
        onSelectPair={setSelectedPair}
        availableBalance={availableCash}
        totalEquity={totalEquity}
        unrealizedPnL={totalUnrealizedPnL}
        autoTradeEnabled={autoTradeEnabled}
        onToggleAutoTrade={() => setAutoTradeEnabled(v => !v)}
        onTriggerShock={handleTriggerShock}
        activeView={activeView}
        onSwitchView={setActiveView}
        onResetBalance={() => handleResetPaperAccount(10000)}
        onOpenPaperModal={() => setIsPaperModalOpen(true)}
        marketMode={marketMode}
        onChangeMarketMode={setMarketMode}
        liveFeedSource={liveFeedSource}
        liveFeedStatus={liveFeedStatus}
      />

      {/* Slim error notice if Live mode fails to reach exchanges */}
      {marketMode === 'live' && liveFeedError && (
        <div className="px-3 py-1 bg-amber-950/50 border-b border-amber-800/50 text-[10px] font-mono text-amber-200 flex items-center justify-between gap-2">
          <span className="truncate">Live feed notice: {liveFeedError}</span>
          <button
            onClick={() => setMarketMode('simulated')}
            className="underline hover:text-white shrink-0"
          >
            Switch to SIM
          </button>
        </div>
      )}

      {/* 2. Main Terminal Content Area */}
      {activeView === 'terminal' ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top Half: Chart (Left) + Order Book & Entry Panel (Right) */}
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-[420px]">
            {/* Interactive Candlestick Chart with Expanding Cone of Uncertainty */}
            <div className="flex-1 h-full min-w-0">
              <CandlestickChart
                candles={currentCandles}
                timeframe={timeframe}
                onTimeframeChange={setTimeframe}
                predictionCone={predictionCone}
                predictionDeltas={predictionDeltas}
                chartSettings={chartSettings}
                onUpdateSettings={newSettings => setChartSettings(prev => ({ ...prev, ...newSettings }))}
                symbol={selectedPair.symbol}
                precision={selectedPair.precision}
                drawings={currentDrawings}
                onAddDrawing={handleAddDrawing}
                onDeleteDrawing={handleDeleteDrawing}
                onClearDrawings={handleClearDrawings}
                aiAssistEnabled={aiAssistEnabled}
                aiAssistLoading={aiAssistLoading}
                aiAssistError={aiAssistError}
                aiAssistSummary={aiSummaryStore[drawingKey] || null}
                onToggleAiAssist={handleToggleAiAssist}
                onRefreshAiAssist={runAiDrawingAnalysis}
              />
            </div>

            {/* Right Trading Deck: Order Book + Order Entry */}
            <div className="w-full lg:w-[460px] xl:w-[500px] flex border-l border-slate-800 bg-[#0a0e17] shrink-0 h-full">
              {/* Live Order Book & Depth */}
              <div className="w-1/2 h-full">
                <OrderBookDepth
                  orderBook={orderBook}
                  currentPrice={selectedPair.price}
                  precision={selectedPair.precision}
                  onPriceSelect={p => {
                    // Pre-fill price
                  }}
                />
              </div>

              {/* Order Entry Panel */}
              <div className="w-1/2 h-full">
                <OrderEntryPanel
                  pair={selectedPair}
                  availableBalance={availableCash}
                  onOpenFaucet={() => setIsPaperModalOpen(true)}
                  onExecuteOrder={executeOrder}
                />
              </div>
            </div>
          </div>

          {/* Bottom Half: Multi-Tab Terminal Manager (Positions, Orders, Bot Signals, Diagnostics) */}
          <div className="h-[210px] shrink-0">
            <BottomTerminalTabs
              positions={positions}
              orders={orders}
              tradeHistory={tradeHistory}
              signalLog={signalLog}
              predictionCone={predictionCone}
              precision={selectedPair.precision}
              onClosePosition={closePosition}
              onCancelOrder={cancelOrder}
            />
          </div>
        </div>
      ) : (
        /* Algorithmic Bots Lab View */
        <div className="flex-1 overflow-hidden">
          <StrategyBotPanel
            strategies={strategies}
            autoTradeEnabled={autoTradeEnabled}
            onToggleAutoTrade={() => setAutoTradeEnabled(v => !v)}
            onToggleStrategy={id =>
              setStrategies(prev =>
                prev.map(s => (s.id === id ? { ...s, enabled: !s.enabled } : s))
              )
            }
            onUpdateStrategy={updated =>
              setStrategies(prev => prev.map(s => (s.id === updated.id ? updated : s)))
            }
            onCreateStrategy={newStrat => setStrategies(prev => [newStrat, ...prev])}
          />
        </div>
      )}

      {/* 3. Paper Money & Simulation Sandbox Modal */}
      <PaperMoneyModal
        isOpen={isPaperModalOpen}
        onClose={() => setIsPaperModalOpen(false)}
        config={paperConfig}
        onUpdateConfig={newCfg => setPaperConfig(prev => ({ ...prev, ...newCfg }))}
        availableCash={availableCash}
        totalEquity={totalEquity}
        realizedPnL={tradeHistory.reduce((acc, t) => acc + t.pnl, 0)}
        unrealizedPnL={totalUnrealizedPnL}
        totalTradesCount={tradeHistory.length}
        onAddFunds={handleAddFunds}
        onResetPaperAccount={handleResetPaperAccount}
      />
    </div>
  );
}
