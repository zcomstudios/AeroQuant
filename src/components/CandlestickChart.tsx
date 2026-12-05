import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import {
  Candle,
  ChartDrawing,
  ChartSettings,
  DrawingPoint,
  DrawingToolType,
  PredictionCone,
  PredictionDeltaPoint,
  Timeframe,
} from '../types/trading';
import { calculateAllIndicators } from '../utils/indicators';
import { getTimeframeIntervalMs } from '../utils/predictiveModel';
import {
  drawPredictionDeltaDottedLines,
  drawPredictedPriceMarkers,
} from '../utils/predictionRenderer';
import {
  drawChartDrawings,
  hitTestDrawing,
} from '../utils/drawingRenderer';
import { ChartRenderSettingsModal } from './ChartRenderSettingsModal';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Layers,
  Settings,
  MousePointer2,
  Minus,
  GitCommitHorizontal,
  Square,
  Sliders,
  AlignJustify,
  Magnet,
  Trash2,
  Undo2,
  Wand2,
  RefreshCw,
  Loader2,
  ChevronDown,
  X,
} from 'lucide-react';

interface CandlestickChartProps {
  candles: Candle[];
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  predictionCone: PredictionCone;
  predictionDeltas?: PredictionDeltaPoint[];
  chartSettings: ChartSettings;
  onUpdateSettings: (settings: Partial<ChartSettings>) => void;
  symbol: string;
  precision: number;
  drawings: ChartDrawing[];
  onAddDrawing: (drawing: ChartDrawing) => void;
  onDeleteDrawing: (id: string) => void;
  onClearDrawings: (scope: 'manual' | 'ai' | 'all') => void;
  aiAssistEnabled: boolean;
  aiAssistLoading: boolean;
  aiAssistError: string | null;
  aiAssistSummary: { bias: string; summary: string } | null;
  onToggleAiAssist: () => void;
  onRefreshAiAssist: () => void;
}

const TOOL_COLORS: Record<Exclude<DrawingToolType, 'select'>, string> = {
  trendline: '#60a5fa',
  hline: '#38bdf8',
  fib: '#f59e0b',
  zone: '#10b981',
  channel: '#a78bfa',
};

export const CandlestickChart: React.FC<CandlestickChartProps> = ({
  candles,
  timeframe,
  onTimeframeChange,
  predictionCone,
  predictionDeltas = [],
  chartSettings,
  onUpdateSettings,
  symbol,
  precision,
  drawings,
  onAddDrawing,
  onDeleteDrawing,
  onClearDrawings,
  aiAssistEnabled,
  aiAssistLoading,
  aiAssistError,
  aiAssistSummary,
  onToggleAiAssist,
  onRefreshAiAssist,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const indicatorsMenuRef = useRef<HTMLDivElement>(null);

  // Zoom and Pan state
  const [visibleCount, setVisibleCount] = useState<number>(75);
  const [verticalScaleMultiplier, setVerticalScaleMultiplier] = useState<number>(1.0);
  const [panOffset, setPanOffset] = useState<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const dragStartXRef = useRef<number>(0);
  const dragStartPanRef = useRef<number>(0);

  // Latest computed viewport metrics for exact pixel <-> data coordinate mapping
  const viewportRef = useRef({
    startSlot: 0,
    slotWidth: 10,
    paddedMin: 0,
    paddedMax: 1,
    mainChartHeight: 300,
    chartWidth: 600,
    rightPriceAxisWidth: 72,
  });

  // Popover & modal state
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [isIndicatorsOpen, setIsIndicatorsOpen] = useState<boolean>(false);

  // Manual Drawing state
  const [activeTool, setActiveTool] = useState<DrawingToolType>('select');
  const [magnetEnabled, setMagnetEnabled] = useState<boolean>(true);
  const [draftStart, setDraftStart] = useState<DrawingPoint | null>(null);
  const [draftDrawing, setDraftDrawing] = useState<ChartDrawing | null>(null);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [hoveredDrawing, setHoveredDrawing] = useState<ChartDrawing | null>(null);

  // Hover Crosshair state
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);

  // Close indicator menu on outside click
  useEffect(() => {
    if (!isIndicatorsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (indicatorsMenuRef.current && !indicatorsMenuRef.current.contains(e.target as Node)) {
        setIsIndicatorsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [isIndicatorsOpen]);

  // Keyboard shortcuts for drawing workflow (Esc cancels tool/draft, Delete removes selection)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'Escape') {
        setDraftStart(null);
        setDraftDrawing(null);
        setActiveTool('select');
        setSelectedDrawingId(null);
        setIsIndicatorsOpen(false);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedDrawingId) {
        onDeleteDrawing(selectedDrawingId);
        setSelectedDrawingId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDrawingId, onDeleteDrawing]);

  // Reset in-progress draft when pair or timeframe switches
  useEffect(() => {
    setDraftStart(null);
    setDraftDrawing(null);
    setSelectedDrawingId(null);
  }, [symbol, timeframe]);

  // Compute indicators
  const indicators = useMemo(() => calculateAllIndicators(candles), [candles]);

  const stepMs = useMemo(() => getTimeframeIntervalMs(timeframe), [timeframe]);

  // Format time for axis labels and HUD with timeframe awareness
  const formatTime = useCallback(
    (timestamp: number, isDetailed: boolean = false) => {
      const date = new Date(timestamp);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const month = months[date.getMonth()];
      const day = date.getDate();
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');

      if (isDetailed) {
        if (timeframe === '1s') {
          return `${month} ${day} ${hours}:${minutes}:${seconds}`;
        }
        if (timeframe === '1m' || timeframe === '5m' || timeframe === '15m') {
          return `${month} ${day} ${hours}:${minutes}`;
        }
        if (timeframe === '1h' || timeframe === '4h') {
          return `${month} ${day} ${hours}:00`;
        }
        return `${month} ${day}, ${date.getFullYear()}`;
      }

      switch (timeframe) {
        case '1s':
          return `${hours}:${minutes}:${seconds}`;
        case '1m':
        case '5m':
        case '15m':
          return `${hours}:${minutes}`;
        case '1h':
          return `${month} ${day} ${hours}:00`;
        case '4h':
          return `${month} ${day} ${hours}h`;
        case '1D':
          return `${month} ${day}`;
        default:
          return `${hours}:${minutes}`;
      }
    },
    [timeframe]
  );

  // Reset pan and calibrate optimal bar scale when timeframe changes
  useEffect(() => {
    setPanOffset(0);
    switch (timeframe) {
      case '1s': setVisibleCount(60); break;
      case '1m': setVisibleCount(75); break;
      case '5m': setVisibleCount(70); break;
      case '15m': setVisibleCount(65); break;
      case '1h': setVisibleCount(60); break;
      case '4h': setVisibleCount(50); break;
      case '1D': setVisibleCount(45); break;
    }
  }, [timeframe]);

  // Compute readable time span covered by visible window
  const visibleTimeSpanLabel = useMemo(() => {
    const totalMs = visibleCount * stepMs;
    const totalSec = totalMs / 1000;
    if (totalSec < 120) return `${Math.round(totalSec)}s`;
    const totalMin = totalSec / 60;
    if (totalMin < 120) return `${Math.round(totalMin)}m`;
    const totalHours = totalMin / 60;
    if (totalHours < 48) return `${+totalHours.toFixed(1)}h`;
    const totalDays = totalHours / 24;
    if (totalDays < 60) return `${+totalDays.toFixed(1)}d`;
    const totalMonths = totalDays / 30;
    return `${+totalMonths.toFixed(1)}mo`;
  }, [visibleCount, stepMs]);

  // Handle Zoom In / Out
  const handleZoom = useCallback((delta: number) => {
    setVisibleCount(prev => Math.max(15, Math.min(240, prev + delta)));
  }, []);

  const resetView = useCallback(() => {
    switch (timeframe) {
      case '1s': setVisibleCount(60); break;
      case '1m': setVisibleCount(75); break;
      case '5m': setVisibleCount(70); break;
      case '15m': setVisibleCount(65); break;
      case '1h': setVisibleCount(60); break;
      case '4h': setVisibleCount(50); break;
      case '1D': setVisibleCount(45); break;
      default: setVisibleCount(75);
    }
    setVerticalScaleMultiplier(1.0);
    setPanOffset(0);
  }, [timeframe]);

  // Standard Pinch-to-Zoom touch gesture engine that alters the scale (not just CSS stretch)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let initialDist: number | null = null;
    let initialSpanY: number | null = null;
    let initialCount = visibleCount;
    let initialVScale = verticalScaleMultiplier;
    let initialPan = panOffset;
    let singleTouchStartX = 0;
    let isPinching = false;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        isPinching = false;
        singleTouchStartX = e.touches[0].clientX;
        initialPan = panOffset;
      } else if (e.touches.length === 2) {
        e.preventDefault();
        isPinching = true;
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dx = t1.clientX - t2.clientX;
        const dy = t1.clientY - t2.clientY;
        initialDist = Math.hypot(dx, dy);
        initialSpanY = Math.abs(dy);
        initialCount = visibleCount;
        initialVScale = verticalScaleMultiplier;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1 && !isPinching) {
        e.preventDefault();
        const deltaX = e.touches[0].clientX - singleTouchStartX;
        const rect = canvas.getBoundingClientRect();
        const slotWidth = (rect.width - 72) / visibleCount;
        const slotsMoved = deltaX / slotWidth;
        const maxPan = candles.length;
        const minPan = -(chartSettings.horizonLength + 10);
        setPanOffset(Math.max(minPan, Math.min(maxPan, initialPan + slotsMoved)));

        // Update crosshair
        const canvasRect = canvas.getBoundingClientRect();
        setHoverPos({
          x: e.touches[0].clientX - canvasRect.left,
          y: e.touches[0].clientY - canvasRect.top,
        });
      } else if (e.touches.length === 2 && initialDist) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dx = t1.clientX - t2.clientX;
        const dy = t1.clientY - t2.clientY;
        const curDist = Math.hypot(dx, dy);
        const curSpanY = Math.abs(dy);

        // 1. Alter Time Scale (horizontal pinch adjusts visibleCount)
        const ratio = curDist / (initialDist || 1);
        if (ratio > 0.05) {
          const newVisible = Math.round(initialCount / ratio);
          setVisibleCount(Math.max(15, Math.min(240, newVisible)));
        }

        // 2. Alter Price Scale (vertical pinch adjusts price amplitude verticalScaleMultiplier)
        if (initialSpanY && initialSpanY > 20 && curSpanY > 15) {
          const yRatio = curSpanY / initialSpanY;
          const newVScale = +(initialVScale * Math.pow(yRatio, 0.75)).toFixed(2);
          setVerticalScaleMultiplier(Math.max(0.5, Math.min(3.5, newVScale)));
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        initialDist = null;
        isPinching = false;
        setHoverPos(null);
      } else if (e.touches.length === 1) {
        isPinching = false;
        singleTouchStartX = e.touches[0].clientX;
        initialPan = panOffset;
      }
    };

    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', handleTouchEnd, { passive: false });

    return () => {
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      canvas.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [visibleCount, verticalScaleMultiplier, panOffset, candles.length, chartSettings.horizonLength]);

  // Main Render Loop on HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Layout configuration
    const subChartHeight = chartSettings.subChart !== 'none' ? 95 : 0;
    const volumeHeight = chartSettings.showVolume ? 45 : 0;
    const rightPriceAxisWidth = 72;
    const bottomTimeAxisHeight = 26;
    const mainChartHeight = height - bottomTimeAxisHeight - subChartHeight - volumeHeight;

    // Background
    ctx.fillStyle = '#0a0e17';
    ctx.fillRect(0, 0, width, height);

    if (candles.length === 0) return;

    // Timeline calculation
    // Forced Timeline Padding: allows the Cone of Uncertainty to extend into empty timeline space
    const futurePaddingCandles = Math.max(chartSettings.horizonLength + 10, 35);
    const totalSlotCount = candles.length + futurePaddingCandles;

    // Candle bar width determined directly by visibleCount (alters scale)
    const slotWidth = (width - rightPriceAxisWidth) / visibleCount;

    // Visible range in slot indices
    const endSlot = totalSlotCount - panOffset;
    const startSlot = Math.max(0, endSlot - visibleCount);

    // Calculate Min and Max Price for the visible range
    let minPrice = Infinity;
    let maxPrice = -Infinity;
    let maxVolume = 1;

    // Check visible candles
    const visibleHistoricalStart = Math.max(0, Math.floor(startSlot));
    const visibleHistoricalEnd = Math.min(candles.length, Math.ceil(endSlot));

    for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
      const c = candles[i];
      if (c.low < minPrice) minPrice = c.low;
      if (c.high > maxPrice) maxPrice = c.high;
      if (c.volume > maxVolume) maxVolume = c.volume;

      // Include indicators in price bounds if toggled
      const ind = indicators[i];
      if (ind) {
        if (chartSettings.showBollingerBands) {
          if (ind.bbUpper && ind.bbUpper > maxPrice) maxPrice = ind.bbUpper;
          if (ind.bbLower && ind.bbLower < minPrice) minPrice = ind.bbLower;
        }
        if (chartSettings.showEma200 && ind.ema200) {
          if (ind.ema200 > maxPrice) maxPrice = ind.ema200;
          if (ind.ema200 < minPrice) minPrice = ind.ema200;
        }
        if (chartSettings.showSupertrend && ind.supertrend) {
          if (ind.supertrend > maxPrice) maxPrice = ind.supertrend;
          if (ind.supertrend < minPrice) minPrice = ind.supertrend;
        }
      }
    }

    // Include visible prediction cone points, softly clamped so wide long-range cones don't flatten candles
    const candleSpan = isFinite(maxPrice - minPrice) && maxPrice > minPrice
      ? maxPrice - minPrice
      : (candles[candles.length - 1]?.close || 1) * 0.02;
    const coneBoundCap = candleSpan * 0.45;
    const baseMin = minPrice;
    const baseMax = maxPrice;

    if (chartSettings.showConeOfUncertainty && predictionCone.expectedPath.length > 0 && endSlot > candles.length - 1) {
      const visibleSteps = Math.min(
        predictionCone.expectedPath.length - 1,
        Math.ceil(endSlot - (candles.length - 1))
      );
      for (let s = 1; s <= visibleSteps; s++) {
        const expP = predictionCone.expectedPath[s]?.price;
        if (expP !== undefined) {
          if (expP > maxPrice) maxPrice = Math.min(baseMax + coneBoundCap, expP);
          if (expP < minPrice) minPrice = Math.max(baseMin - coneBoundCap, expP);
        }
        const hi70 = predictionCone.upperBand70[s]?.price;
        const lo70 = predictionCone.lowerBand70[s]?.price;
        if (hi70 !== undefined && hi70 > maxPrice) maxPrice = Math.min(baseMax + coneBoundCap, hi70);
        if (lo70 !== undefined && lo70 < minPrice) minPrice = Math.max(baseMin - coneBoundCap, lo70);
      }
    }

    // Fallback if price bounds not finite
    if (!isFinite(minPrice) || !isFinite(maxPrice) || minPrice === maxPrice) {
      minPrice = candles[candles.length - 1].close * 0.98;
      maxPrice = candles[candles.length - 1].close * 1.02;
    }

    // Alter scale dynamically: apply verticalScaleMultiplier
    const basePriceRange = maxPrice - minPrice;
    const midPrice = (maxPrice + minPrice) / 2;
    const scaledPriceRange = (basePriceRange / (verticalScaleMultiplier || 1)) * 1.18;
    const paddedMin = midPrice - scaledPriceRange / 2;
    const paddedMax = midPrice + scaledPriceRange / 2;
    const currentPriceRange = paddedMax - paddedMin || 1;

    // Save latest viewport metrics for accurate drawing & hit-testing
    viewportRef.current = {
      startSlot,
      slotWidth,
      paddedMin,
      paddedMax,
      mainChartHeight,
      chartWidth: width - rightPriceAxisWidth,
      rightPriceAxisWidth,
    };

    // Coordinate conversion helpers
    const getX = (slotIndex: number) => (slotIndex - startSlot) * slotWidth;
    const getY = (price: number) =>
      mainChartHeight - ((price - paddedMin) / currentPriceRange) * mainChartHeight;

    // 1. Draw Grid Lines (Toggled via showGridLines)
    const showGrid = chartSettings.showGridLines !== false;
    ctx.strokeStyle = '#151c2e';
    ctx.lineWidth = 1;
    ctx.setLineDash([]);

    // Horizontal price grid
    const priceStep = currentPriceRange / 6;
    for (let p = paddedMin; p <= paddedMax; p += priceStep) {
      const y = getY(p);
      if (showGrid) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width - rightPriceAxisWidth, y);
        ctx.stroke();
      }

      // Price label on right axis
      ctx.fillStyle = '#64748b';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(p.toFixed(precision), width - rightPriceAxisWidth + 8, y + 3);
    }

    // Vertical time grid & time axis (calibrated cleanly by timeframe resolution)
    const getTimeIntervalSlots = (tf: Timeframe, count: number): number => {
      switch (tf) {
        case '1s':
          return count > 120 ? 30 : count > 50 ? 15 : 10;
        case '1m':
          return count > 120 ? 30 : count > 60 ? 15 : 10;
        case '5m':
          // 6 slots = 30 min, 12 slots = 1 hour
          return count > 100 ? 12 : 6;
        case '15m':
          // 4 slots = 1 hour, 8 slots = 2 hours, 16 slots = 4 hours
          return count > 100 ? 16 : count > 50 ? 8 : 4;
        case '1h':
          // 6 slots = 6h, 12 slots = 12h, 24 slots = 24h
          return count > 120 ? 24 : count > 60 ? 12 : 6;
        case '4h':
          // 6 slots = 24h (1d), 12 slots = 48h (2d)
          return count > 100 ? 18 : count > 50 ? 12 : 6;
        case '1D':
          // 7 slots = 1 week, 14 slots = 2 weeks
          return count > 100 ? 14 : 7;
        default:
          return Math.max(8, Math.floor(count / 7));
      }
    };

    const timeIntervalSlots = getTimeIntervalSlots(timeframe, visibleCount);
    for (let s = Math.floor(startSlot / timeIntervalSlots) * timeIntervalSlots; s <= endSlot; s += timeIntervalSlots) {
      const x = getX(s);
      if (x >= 0 && x <= width - rightPriceAxisWidth) {
        if (showGrid) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height - bottomTimeAxisHeight);
          ctx.stroke();
        }

        // Calculate timestamp for slot s safely across historical and future extrapolation slots
        let t: number;
        if (s >= 0 && s < candles.length) {
          t = candles[s].timestamp;
        } else if (s < 0 && candles.length > 0) {
          t = candles[0].timestamp + s * stepMs;
        } else if (candles.length > 0) {
          const futureSteps = s - (candles.length - 1);
          t = candles[candles.length - 1].timestamp + futureSteps * stepMs;
        } else {
          t = Date.now();
        }

        ctx.fillStyle = s >= candles.length ? '#3b82f6' : '#64748b';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(formatTime(t), x, height - 8);
      }
    }

    // 2. Draw Historical Volume Bars
    if (chartSettings.showVolume) {
      const volBaseY = mainChartHeight + volumeHeight;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, mainChartHeight, width - rightPriceAxisWidth, volumeHeight);

      // Volume border line
      ctx.strokeStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, mainChartHeight);
      ctx.lineTo(width - rightPriceAxisWidth, mainChartHeight);
      ctx.stroke();

      for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
        const c = candles[i];
        const x = getX(i);
        const barW = Math.max(1, slotWidth * 0.7);
        const barH = (c.volume / maxVolume) * (volumeHeight - 8);
        const isBull = c.close >= c.open;

        ctx.fillStyle = isBull ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)';
        ctx.fillRect(x - barW / 2, volBaseY - barH, barW, barH);
      }
    }

    // 3. Draw Historical Candlesticks (Supports filled, hollow, and bars styles)
    ctx.setLineDash([]);
    const candleStyle = chartSettings.candleStyle || 'filled';

    for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
      const c = candles[i];
      const x = getX(i);
      const openY = getY(c.open);
      const closeY = getY(c.close);
      const highY = getY(c.high);
      const lowY = getY(c.low);
      const isBull = c.close >= c.open;

      const candleColor = isBull ? '#10b981' : '#f43f5e';
      ctx.strokeStyle = candleColor;
      ctx.fillStyle = candleColor;
      ctx.lineWidth = 1.2;

      if (candleStyle === 'bars') {
        // OHLC Bar format
        ctx.beginPath();
        ctx.moveTo(x, highY);
        ctx.lineTo(x, lowY);
        ctx.stroke();

        const barTickW = Math.max(2, slotWidth * 0.35);
        // Left tick at open
        ctx.beginPath();
        ctx.moveTo(x - barTickW, openY);
        ctx.lineTo(x, openY);
        ctx.stroke();

        // Right tick at close
        ctx.beginPath();
        ctx.moveTo(x, closeY);
        ctx.lineTo(x + barTickW, closeY);
        ctx.stroke();
      } else {
        // High-Low Wick
        ctx.beginPath();
        ctx.moveTo(x, highY);
        ctx.lineTo(x, lowY);
        ctx.stroke();

        // Open-Close Body
        const candleWidth = Math.max(2, slotWidth * 0.75);
        const top = Math.min(openY, closeY);
        const bodyH = Math.max(1.5, Math.abs(closeY - openY));

        if (candleStyle === 'hollow' && isBull) {
          ctx.strokeRect(x - candleWidth / 2, top, candleWidth, bodyH);
        } else {
          ctx.fillRect(x - candleWidth / 2, top, candleWidth, bodyH);
        }
      }
    }

    // 4. Draw Technical Indicator Overlays (Solid lines)
    ctx.setLineDash([]);
    const drawIndicatorLine = (values: (number | undefined)[], color: string, lineWidth: number = 1.2) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      let hasStarted = false;

      for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
        const val = values[i];
        if (val !== undefined) {
          const x = getX(i);
          const y = getY(val);
          if (!hasStarted) {
            ctx.moveTo(x, y);
            hasStarted = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
      ctx.stroke();
    };

    if (chartSettings.showEma9) drawIndicatorLine(indicators.map(ind => ind.ema9), '#38bdf8', 1.2);
    if (chartSettings.showEma21) drawIndicatorLine(indicators.map(ind => ind.ema21), '#fbbf24', 1.2);
    if (chartSettings.showEma50) drawIndicatorLine(indicators.map(ind => ind.ema50), '#a855f7', 1.3);
    if (chartSettings.showEma200) drawIndicatorLine(indicators.map(ind => ind.ema200), '#f97316', 1.45);
    if (chartSettings.showSma20) drawIndicatorLine(indicators.map(ind => ind.sma20), '#f472b6', 1.2);
    if (chartSettings.showVwap) {
      ctx.setLineDash([4, 2]);
      drawIndicatorLine(indicators.map(ind => ind.vwap), '#a78bfa', 1.35);
      ctx.setLineDash([]);
    }

    // Supertrend (10, 3) color-coded trend trailing line
    if (chartSettings.showSupertrend) {
      ctx.lineWidth = 1.6;
      for (let i = Math.max(1, visibleHistoricalStart); i < visibleHistoricalEnd; i++) {
        const cur = indicators[i];
        const prev = indicators[i - 1];
        if (cur?.supertrend === undefined || prev?.supertrend === undefined) continue;
        ctx.strokeStyle = cur.supertrendDir === 'up' ? '#10b981' : '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(getX(i - 1), getY(prev.supertrend));
        ctx.lineTo(getX(i), getY(cur.supertrend));
        ctx.stroke();
      }
    }

    // Bollinger Bands Shaded Channel
    if (chartSettings.showBollingerBands) {
      drawIndicatorLine(indicators.map(ind => ind.bbUpper), 'rgba(6, 182, 212, 0.55)', 0.95);
      ctx.setLineDash([2, 3]);
      drawIndicatorLine(indicators.map(ind => ind.bbMiddle), 'rgba(103, 232, 249, 0.45)', 0.8);
      ctx.setLineDash([]);
      drawIndicatorLine(indicators.map(ind => ind.bbLower), 'rgba(6, 182, 212, 0.55)', 0.95);

      // Shaded band fill
      ctx.fillStyle = 'rgba(6, 182, 212, 0.05)';
      ctx.beginPath();
      let started = false;
      for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
        const u = indicators[i]?.bbUpper;
        if (u !== undefined) {
          const x = getX(i);
          const y = getY(u);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
      for (let i = visibleHistoricalEnd - 1; i >= visibleHistoricalStart; i--) {
        const l = indicators[i]?.bbLower;
        if (l !== undefined) {
          const x = getX(i);
          const y = getY(l);
          ctx.lineTo(x, y);
        }
      }
      ctx.closePath();
      ctx.fill();
    }

    // =========================================================================
    // 5. USER-REQUESTED OVERLAYS (VIA RENDERING UTILITY):
    // A. Actual vs Predicted Difference Dotted Vertical Lines (Cyan/Orange)
    // B. Overlapping Predicted Price Visual Markers
    // =========================================================================
    const activeDeltas = predictionDeltas && predictionDeltas.length > 0 
      ? predictionDeltas 
      : (predictionCone.historicalPredictions || []).map(p => ({
          timestamp: p.timestamp,
          candleIndex: p.candleIndex,
          actualClose: p.actualPrice,
          predictedPrice: p.predictedPrice,
          delta: p.delta,
          deltaPct: p.deltaPct,
          direction: p.direction,
        }));

    if (chartSettings.showPredictionDeltaDottedLines) {
      drawPredictionDeltaDottedLines(
        ctx,
        activeDeltas,
        getX,
        getY,
        visibleHistoricalStart,
        visibleHistoricalEnd
      );
    }

    if (chartSettings.showPredictedOverlapMarkers) {
      drawPredictedPriceMarkers(
        ctx,
        activeDeltas,
        getX,
        getY,
        visibleHistoricalStart,
        visibleHistoricalEnd
      );
    }

    // =========================================================================
    // 6. REFINED PREDICTIVE ENGINE & CONE OF UNCERTAINTY
    // Clean institutional-grade gradient bands, crisp dashed mean trajectory,
    // strict Stitching Anchor at latest candle close, and subtle end labels.
    // =========================================================================
    if (chartSettings.showConeOfUncertainty && predictionCone.expectedPath.length > 1) {
      const anchorIndex = candles.length - 1;
      const anchorX = getX(anchorIndex);
      const anchorY = getY(predictionCone.stitchingAnchor.close);
      const lastStep = predictionCone.expectedPath.length - 1;
      const endX = getX(anchorIndex + lastStep);
      const getPredX = (stepIndex: number) => getX(anchorIndex + stepIndex);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width - rightPriceAxisWidth, mainChartHeight);
      ctx.clip();

      // Subtle vertical "NOW" divider separating verified truth from forecast space
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(anchorX, 0);
      ctx.lineTo(anchorX, mainChartHeight);
      ctx.stroke();

      // A. Smooth fading 95% outer & 70% inner confidence cone gradients
      const outerGrad = ctx.createLinearGradient(anchorX, 0, Math.max(anchorX + 1, endX), 0);
      outerGrad.addColorStop(0, 'rgba(59, 130, 246, 0.14)');
      outerGrad.addColorStop(0.65, 'rgba(59, 130, 246, 0.055)');
      outerGrad.addColorStop(1, 'rgba(59, 130, 246, 0.015)');

      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      for (let s = 1; s <= lastStep; s++) {
        ctx.lineTo(getPredX(s), getY(predictionCone.upperBand95[s].price));
      }
      for (let s = lastStep; s >= 1; s--) {
        ctx.lineTo(getPredX(s), getY(predictionCone.lowerBand95[s].price));
      }
      ctx.closePath();
      ctx.fill();

      const innerGrad = ctx.createLinearGradient(anchorX, 0, Math.max(anchorX + 1, endX), 0);
      innerGrad.addColorStop(0, 'rgba(59, 130, 246, 0.18)');
      innerGrad.addColorStop(0.7, 'rgba(59, 130, 246, 0.09)');
      innerGrad.addColorStop(1, 'rgba(59, 130, 246, 0.035)');

      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      for (let s = 1; s <= lastStep; s++) {
        ctx.lineTo(getPredX(s), getY(predictionCone.upperBand70[s].price));
      }
      for (let s = lastStep; s >= 1; s--) {
        ctx.lineTo(getPredX(s), getY(predictionCone.lowerBand70[s].price));
      }
      ctx.closePath();
      ctx.fill();

      // Delicate dashed 95% envelope edges
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.30)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      for (let s = 1; s <= lastStep; s++) {
        ctx.lineTo(getPredX(s), getY(predictionCone.upperBand95[s].price));
      }
      ctx.moveTo(anchorX, anchorY);
      for (let s = 1; s <= lastStep; s++) {
        ctx.lineTo(getPredX(s), getY(predictionCone.lowerBand95[s].price));
      }
      ctx.stroke();

      // B. Monte Carlo simulation fan (whisper-subtle when toggled on)
      if (chartSettings.showMonteCarloFan && predictionCone.monteCarloPaths) {
        ctx.setLineDash([1.5, 3.5]);
        ctx.lineWidth = 0.65;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        for (const simPath of predictionCone.monteCarloPaths) {
          ctx.beginPath();
          ctx.moveTo(anchorX, anchorY);
          for (let s = 1; s < simPath.length; s++) {
            ctx.lineTo(getPredX(s), getY(simPath[s].price));
          }
          ctx.stroke();
        }
      }

      // C. Bull & Bear Scenario Pathways (crisp, non-garish dashed lines)
      if (chartSettings.showBullBearScenarios) {
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.15;

        ctx.strokeStyle = 'rgba(16, 185, 129, 0.68)';
        ctx.beginPath();
        ctx.moveTo(anchorX, anchorY);
        for (let s = 1; s < predictionCone.bullPath.length; s++) {
          ctx.lineTo(getPredX(s), getY(predictionCone.bullPath[s].price));
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(244, 63, 94, 0.68)';
        ctx.beginPath();
        ctx.moveTo(anchorX, anchorY);
        for (let s = 1; s < predictionCone.bearPath.length; s++) {
          ctx.lineTo(getPredX(s), getY(predictionCone.bearPath[s].price));
        }
        ctx.stroke();
      }

      // D. Expected Median Trajectory (#3b82f6 clean dashed line)
      if (chartSettings.showMedianTrendPath) {
        ctx.setLineDash([5, 3.5]);
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.85;
        ctx.beginPath();
        ctx.moveTo(anchorX, anchorY);
        for (let s = 1; s <= lastStep; s++) {
          ctx.lineTo(getPredX(s), getY(predictionCone.expectedPath[s].price));
        }
        ctx.stroke();

        // Compact end-of-horizon readout dot & target price
        const finalMean = predictionCone.expectedPath[lastStep].price;
        const finalY = getY(finalMean);
        if (endX < width - rightPriceAxisWidth - 4 && finalY > 12 && finalY < mainChartHeight - 12) {
          ctx.setLineDash([]);
          ctx.fillStyle = '#3b82f6';
          ctx.beginPath();
          ctx.arc(endX, finalY, 2.5, 0, Math.PI * 2);
          ctx.fill();

          const pctStr = `${predictionCone.projectedReturnPct >= 0 ? '+' : ''}${predictionCone.projectedReturnPct.toFixed(2)}%`;
          ctx.font = '9px "JetBrains Mono", monospace';
          ctx.fillStyle = '#93c5fd';
          ctx.textAlign = 'left';
          ctx.fillText(`${finalMean.toFixed(precision)} (${pctStr})`, endX + 6, finalY + 3);
        }
      }

      // E. Minimalist Stitching Anchor pin at exact latest candle close
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(anchorX, anchorY, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(59, 130, 246, 0.20)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(anchorX, anchorY, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = '#3b82f6';
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Quiet "NOW" marker at top of divider
      ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.font = '8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NOW', anchorX, 12);

      ctx.restore();
    }

    // =========================================================================
    // 6B. MANUAL & AI-ASSISTED CHART DRAWINGS
    // =========================================================================
    const visibleDrawings = aiAssistEnabled
      ? drawings
      : drawings.filter(d => d.source !== 'ai');

    drawChartDrawings(
      ctx,
      visibleDrawings,
      draftDrawing,
      selectedDrawingId,
      candles,
      stepMs,
      getX,
      getY,
      width - rightPriceAxisWidth,
      mainChartHeight,
      rightPriceAxisWidth,
      precision
    );

    // 7. Draw Sub-chart (RSI or MACD)
    if (chartSettings.subChart !== 'none') {
      const subChartStartY = mainChartHeight + volumeHeight;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, subChartStartY, width - rightPriceAxisWidth, subChartHeight);

      // Separator line
      ctx.strokeStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, subChartStartY);
      ctx.lineTo(width - rightPriceAxisWidth, subChartStartY);
      ctx.stroke();

      if (chartSettings.subChart === 'rsi') {
        // RSI levels: 70, 50, 30
        const getRsiY = (val: number) => subChartStartY + subChartHeight - (val / 100) * subChartHeight;
        
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.3)';
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(0, getRsiY(70));
        ctx.lineTo(width - rightPriceAxisWidth, getRsiY(70));
        ctx.stroke();

        ctx.strokeStyle = 'rgba(100, 116, 139, 0.2)';
        ctx.beginPath();
        ctx.moveTo(0, getRsiY(50));
        ctx.lineTo(width - rightPriceAxisWidth, getRsiY(50));
        ctx.stroke();

        ctx.strokeStyle = 'rgba(34, 197, 94, 0.3)';
        ctx.beginPath();
        ctx.moveTo(0, getRsiY(30));
        ctx.lineTo(width - rightPriceAxisWidth, getRsiY(30));
        ctx.stroke();
        ctx.setLineDash([]);

        // RSI curve
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        let rsiStarted = false;
        for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
          const r = indicators[i]?.rsi;
          if (r !== undefined) {
            const x = getX(i);
            const y = getRsiY(r);
            if (!rsiStarted) {
              ctx.moveTo(x, y);
              rsiStarted = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
        }
        ctx.stroke();

        // RSI labels
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('RSI (14)', 8, subChartStartY + 14);
        ctx.fillText('70', width - rightPriceAxisWidth + 8, getRsiY(70) + 3);
        ctx.fillText('30', width - rightPriceAxisWidth + 8, getRsiY(30) + 3);
      } else if (chartSettings.subChart === 'macd') {
        // MACD Histogram & Lines
        let maxMacd = 0.001;
        for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
          const ind = indicators[i];
          if (ind) {
            if (ind.macdHist !== undefined) maxMacd = Math.max(maxMacd, Math.abs(ind.macdHist));
            if (ind.macdLine !== undefined) maxMacd = Math.max(maxMacd, Math.abs(ind.macdLine));
          }
        }
        const getMacdY = (v: number) => subChartStartY + (subChartHeight / 2) - (v / (maxMacd * 2.2)) * (subChartHeight / 2);

        // Zero line
        ctx.strokeStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(0, getMacdY(0));
        ctx.lineTo(width - rightPriceAxisWidth, getMacdY(0));
        ctx.stroke();

        // Histogram bars
        for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
          const h = indicators[i]?.macdHist;
          if (h !== undefined) {
            const x = getX(i);
            const zeroY = getMacdY(0);
            const barY = getMacdY(h);
            const w = Math.max(1, slotWidth * 0.6);
            ctx.fillStyle = h >= 0 ? '#10b981' : '#f43f5e';
            ctx.fillRect(x - w / 2, Math.min(zeroY, barY), w, Math.abs(barY - zeroY));
          }
        }

        // MACD line
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let macdStarted = false;
        for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
          const m = indicators[i]?.macdLine;
          if (m !== undefined) {
            const x = getX(i);
            const y = getMacdY(m);
            if (!macdStarted) {
              ctx.moveTo(x, y);
              macdStarted = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
        }
        ctx.stroke();

        // Signal line
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let sigStarted = false;
        for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
          const s = indicators[i]?.macdSignal;
          if (s !== undefined) {
            const x = getX(i);
            const y = getMacdY(s);
            if (!sigStarted) {
              ctx.moveTo(x, y);
              sigStarted = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
        }
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('MACD (12, 26, 9)', 8, subChartStartY + 14);
      } else if (chartSettings.subChart === 'atr') {
        let minAtr = Infinity;
        let maxAtr = -Infinity;
        for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
          const a = indicators[i]?.atr;
          if (a !== undefined) {
            if (a < minAtr) minAtr = a;
            if (a > maxAtr) maxAtr = a;
          }
        }
        if (isFinite(minAtr) && isFinite(maxAtr)) {
          const span = maxAtr - minAtr || 1;
          const getAtrY = (val: number) =>
            subChartStartY + subChartHeight - 10 - ((val - minAtr) / span) * (subChartHeight - 24);

          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          let started = false;
          for (let i = visibleHistoricalStart; i < visibleHistoricalEnd; i++) {
            const a = indicators[i]?.atr;
            if (a !== undefined) {
              const x = getX(i);
              const y = getAtrY(a);
              if (!started) {
                ctx.moveTo(x, y);
                started = true;
              } else {
                ctx.lineTo(x, y);
              }
            }
          }
          ctx.stroke();

          const latestAtr = indicators[candles.length - 1]?.atr;
          ctx.fillStyle = '#94a3b8';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(
            `ATR (14)${latestAtr !== undefined ? ` · ${latestAtr.toFixed(precision)}` : ''}`,
            8,
            subChartStartY + 14
          );
        }
      }
    }

    // 8. Draw Current Real-Time Price Tag on Price Axis
    const currentPrice = candles[candles.length - 1].close;
    const currentPriceY = getY(currentPrice);
    if (currentPriceY >= 0 && currentPriceY <= mainChartHeight) {
      // Dashed horizontal price guideline
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, currentPriceY);
      ctx.lineTo(width - rightPriceAxisWidth, currentPriceY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Neon price badge on right axis
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(width - rightPriceAxisWidth, currentPriceY - 10, rightPriceAxisWidth, 20);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(currentPrice.toFixed(precision), width - rightPriceAxisWidth + 6, currentPriceY + 4);
    }

    // 9. Crosshair & Interactive Inspection
    if (hoverPos && hoverPos.x < width - rightPriceAxisWidth) {
      const hx = hoverPos.x;
      const hy = hoverPos.y;

      // Draw crosshair lines
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.8;

      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, height - bottomTimeAxisHeight);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, hy);
      ctx.lineTo(width - rightPriceAxisWidth, hy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Price indicator on axis for crosshair
      if (hy <= mainChartHeight) {
        const hoveredPrice = paddedMax - (hy / mainChartHeight) * currentPriceRange;
        ctx.fillStyle = '#334155';
        ctx.fillRect(width - rightPriceAxisWidth, hy - 9, rightPriceAxisWidth, 18);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(hoveredPrice.toFixed(precision), width - rightPriceAxisWidth + 6, hy + 4);
      }
    }
  }, [
    candles,
    indicators,
    predictionCone,
    predictionDeltas,
    chartSettings,
    visibleCount,
    verticalScaleMultiplier,
    panOffset,
    hoverPos,
    timeframe,
    precision,
    formatTime,
    stepMs,
    drawings,
    draftDrawing,
    selectedDrawingId,
    aiAssistEnabled,
  ]);

  // Convert canvas pixel coordinates to timestamp + price (with optional OHLC magnet snap)
  const pixelToData = useCallback(
    (px: number, py: number, useMagnet: boolean): DrawingPoint | null => {
      if (candles.length === 0) return null;
      const vp = viewportRef.current;
      const clampedY = Math.max(0, Math.min(vp.mainChartHeight, py));
      const rawSlot = vp.startSlot + px / (vp.slotWidth || 1);
      const roundedIdx = Math.round(rawSlot);
      const priceRange = vp.paddedMax - vp.paddedMin || 1;
      let price = vp.paddedMax - (clampedY / (vp.mainChartHeight || 1)) * priceRange;

      let timestamp: number;
      if (roundedIdx >= 0 && roundedIdx < candles.length) {
        const c = candles[roundedIdx];
        timestamp = c.timestamp;
        if (useMagnet) {
          // Snap to nearest OHLC value on that candle if within ~18px vertically
          const candidates = [c.high, c.low, c.open, c.close];
          let best = price;
          let bestDist = Infinity;
          for (const val of candidates) {
            const cy = vp.mainChartHeight - ((val - vp.paddedMin) / priceRange) * vp.mainChartHeight;
            const dist = Math.abs(cy - clampedY);
            if (dist < bestDist) {
              bestDist = dist;
              best = val;
            }
          }
          if (bestDist <= 18) price = best;
        }
      } else if (roundedIdx < 0) {
        timestamp = candles[0].timestamp + roundedIdx * stepMs;
      } else {
        timestamp = candles[candles.length - 1].timestamp + (roundedIdx - (candles.length - 1)) * stepMs;
      }

      return { timestamp, price: +price.toFixed(precision) };
    },
    [candles, stepMs, precision]
  );

  // Mouse Handlers for Drawing, Selection, Pan, and Hover
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const vp = viewportRef.current;

    if (activeTool !== 'select' && x < vp.chartWidth && y <= vp.mainChartHeight) {
      const pt = pixelToData(x, y, magnetEnabled);
      if (!pt) return;

      if (activeTool === 'hline') {
        const newDrawing: ChartDrawing = {
          id: `manual-${Date.now()}`,
          tool: 'hline',
          source: 'manual',
          points: [pt, pt],
          color: TOOL_COLORS.hline,
          label: `S/R ${pt.price.toFixed(precision)}`,
        };
        onAddDrawing(newDrawing);
        setSelectedDrawingId(newDrawing.id);
        setActiveTool('select');
        return;
      }

      if (!draftStart) {
        setDraftStart(pt);
        setDraftDrawing({
          id: 'draft',
          tool: activeTool,
          source: 'manual',
          points: [pt, pt],
          color: TOOL_COLORS[activeTool],
        });
      } else {
        const finalDrawing: ChartDrawing = {
          id: `manual-${Date.now()}`,
          tool: activeTool,
          source: 'manual',
          points: [draftStart, pt],
          color: TOOL_COLORS[activeTool],
          label:
            activeTool === 'trendline'
              ? 'Trendline'
              : activeTool === 'fib'
                ? 'Fib Retrace'
                : activeTool === 'zone'
                  ? 'Zone'
                  : 'Channel',
        };
        onAddDrawing(finalDrawing);
        setSelectedDrawingId(finalDrawing.id);
        setDraftStart(null);
        setDraftDrawing(null);
        setActiveTool('select');
      }
      return;
    }

    // In select mode, check if user clicked a drawing first
    if (x < vp.chartWidth && y <= vp.mainChartHeight) {
      const visibleDrawings = aiAssistEnabled
        ? drawings
        : drawings.filter(d => d.source !== 'ai');
      const priceRange = vp.paddedMax - vp.paddedMin || 1;
      const getX = (slot: number) => (slot - vp.startSlot) * vp.slotWidth;
      const getY = (p: number) => vp.mainChartHeight - ((p - vp.paddedMin) / priceRange) * vp.mainChartHeight;
      const hit = hitTestDrawing(x, y, visibleDrawings, candles, stepMs, getX, getY, 8);
      if (hit) {
        setSelectedDrawingId(hit.id);
      } else {
        setSelectedDrawingId(null);
      }
    }

    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartPanRef.current = panOffset;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const vp = viewportRef.current;

    setHoverPos({ x, y });

    // Live preview while placing second point of a manual drawing
    if (activeTool !== 'select' && activeTool !== 'hline' && draftStart) {
      const pt = pixelToData(x, y, magnetEnabled);
      if (pt) {
        setDraftDrawing({
          id: 'draft',
          tool: activeTool,
          source: 'manual',
          points: [draftStart, pt],
          color: TOOL_COLORS[activeTool],
        });
      }
      return;
    }

    if (isDraggingRef.current) {
      const deltaX = e.clientX - dragStartXRef.current;
      const slotWidth = (rect.width - 72) / visibleCount;
      const slotsMoved = deltaX / slotWidth;
      const maxPan = candles.length;
      const minPan = -(chartSettings.horizonLength + 10);
      setPanOffset(Math.max(minPan, Math.min(maxPan, dragStartPanRef.current + slotsMoved)));
      return;
    }

    // Hover hit-test for showing AI rationale / drawing label in HUD
    if (activeTool === 'select' && x < vp.chartWidth && y <= vp.mainChartHeight) {
      const visibleDrawings = aiAssistEnabled
        ? drawings
        : drawings.filter(d => d.source !== 'ai');
      const priceRange = vp.paddedMax - vp.paddedMin || 1;
      const getX = (slot: number) => (slot - vp.startSlot) * vp.slotWidth;
      const getY = (p: number) => vp.mainChartHeight - ((p - vp.paddedMin) / priceRange) * vp.mainChartHeight;
      const hit = hitTestDrawing(x, y, visibleDrawings, candles, stepMs, getX, getY, 7);
      setHoveredDrawing(hit);
    } else if (hoveredDrawing) {
      setHoveredDrawing(null);
    }
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleMouseLeave = () => {
    isDraggingRef.current = false;
    setHoverPos(null);
    setHoveredDrawing(null);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const zoomDelta = e.deltaY > 0 ? 5 : -5;
    handleZoom(zoomDelta);
  };

  // Inspect slot currently under hover for HUD
  const hoveredSlotInfo = useMemo(() => {
    if (!hoverPos || !canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const rightAxisWidth = 72;
    if (hoverPos.x > rect.width - rightAxisWidth) return null;

    const futurePaddingCandles = Math.max(chartSettings.horizonLength + 10, 35);
    const totalSlotCount = candles.length + futurePaddingCandles;
    const endSlot = totalSlotCount - panOffset;
    const startSlot = Math.max(0, endSlot - visibleCount);
    const slotWidth = (rect.width - rightAxisWidth) / visibleCount;

    const slotIndex = Math.round(startSlot + hoverPos.x / slotWidth);

    if (slotIndex >= 0 && slotIndex < candles.length) {
      // Historical Candle
      const candle = candles[slotIndex];
      const ind = indicators[slotIndex];
      const deltaPt = predictionDeltas?.find(p => p.candleIndex === slotIndex) ||
        (predictionCone.historicalPredictions?.find(p => p.candleIndex === slotIndex)
          ? {
              predictedPrice: predictionCone.historicalPredictions.find(p => p.candleIndex === slotIndex)!.predictedPrice,
              delta: predictionCone.historicalPredictions.find(p => p.candleIndex === slotIndex)!.delta,
              deltaPct: predictionCone.historicalPredictions.find(p => p.candleIndex === slotIndex)!.deltaPct,
              direction: predictionCone.historicalPredictions.find(p => p.candleIndex === slotIndex)!.direction,
            }
          : undefined);

      return {
        type: 'historical' as const,
        candle,
        ind,
        deltaPt,
        index: slotIndex,
      };
    } else if (slotIndex >= candles.length && slotIndex < candles.length + predictionCone.horizonCandles) {
      // Future Extrapolation Slot
      const stepIndex = slotIndex - (candles.length - 1);
      const expectedPt = predictionCone.expectedPath[stepIndex];
      const upper95 = predictionCone.upperBand95[stepIndex];
      const lower95 = predictionCone.lowerBand95[stepIndex];
      const bull = predictionCone.bullPath[stepIndex];
      const bear = predictionCone.bearPath[stepIndex];

      return {
        type: 'prediction' as const,
        stepIndex,
        timestamp: expectedPt?.timestamp || Date.now(),
        price: expectedPt?.price || 0,
        upper95: upper95?.price || 0,
        lower95: lower95?.price || 0,
        bull: bull?.price || 0,
        bear: bear?.price || 0,
        deltaPct: expectedPt ? ((expectedPt.price - predictionCone.stitchingAnchor.close) / predictionCone.stitchingAnchor.close) * 100 : 0,
      };
    }
    return null;
  }, [hoverPos, candles, indicators, predictionCone, predictionDeltas, panOffset, visibleCount, chartSettings.horizonLength]);

  const latestCandle = candles[candles.length - 1];

  // Count active overlays for badge
  const activeOverlaysCount = useMemo(() => {
    let count = 0;
    if (chartSettings.showPredictedOverlapMarkers) count++;
    if (chartSettings.showPredictionDeltaDottedLines) count++;
    if (chartSettings.showConeOfUncertainty) count++;
    if (chartSettings.showEma9) count++;
    if (chartSettings.showEma21) count++;
    if (chartSettings.showEma50) count++;
    if (chartSettings.showEma200) count++;
    if (chartSettings.showSma20) count++;
    if (chartSettings.showVwap) count++;
    if (chartSettings.showSupertrend) count++;
    if (chartSettings.showBollingerBands) count++;
    if (chartSettings.showVolume) count++;
    if (chartSettings.subChart !== 'none') count++;
    return count;
  }, [chartSettings]);

  const manualDrawingsCount = useMemo(
    () => drawings.filter(d => d.source === 'manual').length,
    [drawings]
  );

  const handleUndoManual = useCallback(() => {
    for (let i = drawings.length - 1; i >= 0; i--) {
      if (drawings[i].source === 'manual') {
        onDeleteDrawing(drawings[i].id);
        return;
      }
    }
  }, [drawings, onDeleteDrawing]);

  return (
    <div className="flex flex-col h-full bg-[#0a0e17] select-none text-slate-200" ref={containerRef}>
      {/* Top Chart Toolbar */}
      <div className="flex flex-wrap items-center justify-between border-b border-slate-800/80 px-2.5 py-1 bg-[#0d1322] gap-1.5 text-xs">
        {/* Left Toolbar: Timeframe Selector */}
        <div className="flex items-center gap-0.5">
          <span className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase mr-1 font-mono">TF</span>
          {(['1s', '1m', '5m', '15m', '1h', '4h', '1D'] as Timeframe[]).map(tf => (
            <button
              key={tf}
              onClick={() => onTimeframeChange(tf)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium transition-colors ${
                timeframe === tf
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Center Toolbar: Quick Indicators Popover, AI Auto-Draw Toggle & Settings Gear */}
        <div className="flex items-center gap-1.5">
          {/* Quick Indicators Dropdown Popover */}
          <div className="relative" ref={indicatorsMenuRef}>
            <button
              onClick={() => setIsIndicatorsOpen(v => !v)}
              className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono transition-colors ${
                isIndicatorsOpen
                  ? 'bg-blue-600/20 border-blue-500/60 text-blue-300'
                  : 'bg-[#131b2e] hover:bg-[#1a253d] border-slate-700/80 text-slate-200'
              }`}
              title="Toggle indicator and forecast overlays"
            >
              <Layers className="w-3 h-3 text-sky-400" />
              <span className="font-semibold">Indicators</span>
              <span className="text-slate-400">({activeOverlaysCount})</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {isIndicatorsOpen && (
              <div className="absolute left-0 top-full mt-1 z-40 w-64 bg-[#0c1220] border border-slate-700/90 rounded-lg shadow-2xl p-2.5 text-[11px] font-mono space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Price Overlays
                  </span>
                  <button
                    onClick={() => setIsIndicatorsOpen(false)}
                    className="text-slate-500 hover:text-slate-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  {[
                    { key: 'showEma9', label: 'EMA 9', color: 'text-sky-400' },
                    { key: 'showEma21', label: 'EMA 21', color: 'text-amber-400' },
                    { key: 'showEma50', label: 'EMA 50', color: 'text-purple-400' },
                    { key: 'showEma200', label: 'EMA 200', color: 'text-orange-400' },
                    { key: 'showSma20', label: 'SMA 20', color: 'text-pink-400' },
                    { key: 'showVwap', label: 'VWAP', color: 'text-violet-400' },
                    { key: 'showBollingerBands', label: 'Bollinger', color: 'text-cyan-400' },
                    { key: 'showSupertrend', label: 'Supertrend', color: 'text-emerald-400' },
                    { key: 'showVolume', label: 'Volume', color: 'text-slate-300' },
                  ].map(item => (
                    <label
                      key={item.key}
                      className="flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-800/70 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(chartSettings[item.key as keyof ChartSettings])}
                        onChange={e => onUpdateSettings({ [item.key]: e.target.checked })}
                        className="accent-blue-500 w-3 h-3"
                      />
                      <span className={`text-[10px] ${item.color}`}>{item.label}</span>
                    </label>
                  ))}
                </div>

                <div className="border-t border-slate-800 pt-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                    Forecast Layers
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      { key: 'showConeOfUncertainty', label: 'Cone Bands', color: 'text-blue-400' },
                      { key: 'showMedianTrendPath', label: 'Mean Path', color: 'text-blue-300' },
                      { key: 'showBullBearScenarios', label: 'Bull / Bear', color: 'text-emerald-400' },
                      { key: 'showMonteCarloFan', label: 'Monte Carlo', color: 'text-slate-400' },
                      { key: 'showPredictedOverlapMarkers', label: 'Pred Markers', color: 'text-cyan-300' },
                      { key: 'showPredictionDeltaDottedLines', label: 'Delta Lines', color: 'text-orange-300' },
                    ].map(item => (
                      <label
                        key={item.key}
                        className="flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-800/70 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(chartSettings[item.key as keyof ChartSettings])}
                          onChange={e => onUpdateSettings({ [item.key]: e.target.checked })}
                          className="accent-blue-500 w-3 h-3"
                        />
                        <span className={`text-[10px] ${item.color}`}>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-800 pt-2 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase">Sub-Chart</span>
                  <div className="flex gap-0.5 bg-[#070a12] p-0.5 rounded border border-slate-800">
                    {(['none', 'rsi', 'macd', 'atr'] as const).map(osc => (
                      <button
                        key={osc}
                        onClick={() => onUpdateSettings({ subChart: osc })}
                        className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-semibold ${
                          chartSettings.subChart === osc
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {osc}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* AI Auto-Draw Toggle */}
          <div className="flex items-center">
            <button
              onClick={onToggleAiAssist}
              disabled={aiAssistLoading}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded-l border text-[10px] font-mono font-semibold transition-colors ${
                aiAssistEnabled
                  ? 'bg-violet-600/25 border-violet-500/60 text-violet-200 hover:bg-violet-600/35'
                  : 'bg-[#131b2e] border-slate-700/80 text-slate-300 hover:border-violet-500/50 hover:text-violet-200'
              } ${!aiAssistEnabled ? 'rounded-r' : ''}`}
              title="Toggle AI-assisted automatic indicator drawing on optimal swing points"
            >
              {aiAssistLoading ? (
                <Loader2 className="w-3 h-3 animate-spin text-violet-300" />
              ) : (
                <Wand2 className="w-3 h-3 text-violet-400" />
              )}
              <span>AI Draw {aiAssistEnabled ? 'ON' : 'OFF'}</span>
            </button>
            {aiAssistEnabled && (
              <button
                onClick={onRefreshAiAssist}
                disabled={aiAssistLoading}
                className="px-1.5 py-0.5 rounded-r border border-l-0 border-violet-500/60 bg-violet-600/20 hover:bg-violet-600/35 text-violet-200 transition-colors"
                title="Re-analyze current candles and redraw AI levels"
              >
                <RefreshCw className={`w-3 h-3 ${aiAssistLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          {/* Chart Settings modal overlay via Gear Icon */}
          <button
            onClick={() => setIsSettingsModalOpen(true)}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#131b2e] hover:bg-[#1a253d] text-slate-200 border border-slate-700/80 hover:border-blue-500/50 transition-colors font-mono text-[10px] group"
            title="Open Chart Settings Modal"
          >
            <Settings className="w-3.5 h-3.5 text-blue-400 group-hover:rotate-45 transition-transform" />
            <span className="hidden md:inline font-semibold tracking-tight">Settings</span>
          </button>
        </div>

        {/* Right Toolbar: Zoom & Scale Controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
            <span className="bg-[#101726] border border-slate-700/60 px-1.5 py-0.5 rounded text-slate-300">
              {timeframe} · {visibleTimeSpanLabel}
            </span>
            <span>Scale: {visibleCount}b</span>
            {verticalScaleMultiplier !== 1.0 && (
              <span className="text-blue-400">({verticalScaleMultiplier}x)</span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => handleZoom(-10)}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
              title="Zoom In (Scale Time Resolution)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleZoom(10)}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
              title="Zoom Out (Scale Time Resolution)"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={resetView}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
              title="Reset View & Scale (1-Click Restore)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Floating HUD: Shows Candle Data, Predictive Cone Horizon, or Overlapping AI Delta */}
      <div className="px-3 py-1.5 bg-[#0a0e17]/95 border-b border-slate-900/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono">
        {hoveredSlotInfo ? (
          hoveredSlotInfo.type === 'historical' ? (
            <div className="flex items-center gap-3">
              <span className="text-slate-400 font-semibold">{formatTime(hoveredSlotInfo.candle.timestamp, true)}</span>
              <span>O: <span className="text-slate-200 font-semibold">{hoveredSlotInfo.candle.open.toFixed(precision)}</span></span>
              <span>H: <span className="text-emerald-400 font-semibold">{hoveredSlotInfo.candle.high.toFixed(precision)}</span></span>
              <span>L: <span className="text-rose-400 font-semibold">{hoveredSlotInfo.candle.low.toFixed(precision)}</span></span>
              <span>C: <span className="text-slate-200 font-semibold">{hoveredSlotInfo.candle.close.toFixed(precision)}</span></span>
              <span>V: <span className="text-slate-400">{hoveredSlotInfo.candle.volume.toLocaleString()}</span></span>
              
              {/* Show Overlapping Prediction Telemetry if available for this bar */}
              {hoveredSlotInfo.deltaPt && (
                <span className={`flex items-center gap-1 font-bold ${
                  hoveredSlotInfo.deltaPt.direction === 'UP' ? 'text-cyan-400' : 'text-orange-400'
                }`}>
                  <span className="w-1.5 h-1.5 rotate-45 inline-block bg-current"></span>
                  PRED: ${hoveredSlotInfo.deltaPt.predictedPrice.toFixed(precision)}
                  <span className="text-[9px] opacity-90">
                    (Δ {hoveredSlotInfo.deltaPt.delta >= 0 ? '+' : ''}{hoveredSlotInfo.deltaPt.delta.toFixed(precision)} / {hoveredSlotInfo.deltaPt.deltaPct >= 0 ? '+' : ''}{hoveredSlotInfo.deltaPt.deltaPct}%)
                  </span>
                </span>
              )}

              {hoveredSlotInfo.ind?.rsi !== undefined && (
                <span className="text-purple-400">RSI: {hoveredSlotInfo.ind.rsi.toFixed(1)}</span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3 text-[11px]">
              <span className="text-blue-400 font-semibold">
                Forecast +{hoveredSlotInfo.stepIndex} bars
              </span>
              <span className="text-slate-400">{formatTime(hoveredSlotInfo.timestamp, true)}</span>
              <span>Mean <span className="text-blue-300 font-semibold">{hoveredSlotInfo.price.toFixed(precision)}</span></span>
              <span className={hoveredSlotInfo.deltaPct >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                {hoveredSlotInfo.deltaPct >= 0 ? '+' : ''}{hoveredSlotInfo.deltaPct.toFixed(2)}%
              </span>
              <span className="text-slate-400 hidden md:inline">
                95% [{hoveredSlotInfo.lower95.toFixed(precision)} – {hoveredSlotInfo.upper95.toFixed(precision)}]
              </span>
            </div>
          )
        ) : (
          latestCandle && (
            <div className="flex items-center gap-3 text-[11px] truncate">
              <span className="text-slate-400 font-semibold">{symbol}</span>
              <span className="text-slate-100 font-bold text-xs">
                ${latestCandle.close.toFixed(precision)}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">
                Drift <span className={predictionCone.projectedReturnPct >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                  {predictionCone.projectedReturnPct >= 0 ? '+' : ''}{predictionCone.projectedReturnPct.toFixed(2)}%
                </span>
              </span>
              {hoveredDrawing && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-violet-300 truncate">
                    {hoveredDrawing.source === 'ai' ? 'AI ' : ''}{hoveredDrawing.label || hoveredDrawing.tool}
                    {hoveredDrawing.reason ? ` — ${hoveredDrawing.reason}` : ''}
                  </span>
                </>
              )}
              {!hoveredDrawing && aiAssistEnabled && aiAssistSummary && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-violet-300/90 truncate hidden md:inline">
                    AI {aiAssistSummary.bias}: {aiAssistSummary.summary}
                  </span>
                </>
              )}
              {!hoveredDrawing && activeTool !== 'select' && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-sky-300">
                    {activeTool === 'hline'
                      ? 'Click chart to place level'
                      : draftStart
                        ? 'Click second point to finish (Esc to cancel)'
                        : 'Click start point on chart'}
                  </span>
                </>
              )}
            </div>
          )
        )}
      </div>

      {/* Inline AI Assist Error Banner (propagates real server errors transparently) */}
      {aiAssistError && (
        <div className="px-3 py-1 bg-rose-950/50 border-b border-rose-800/50 text-[10px] font-mono text-rose-300 flex items-center justify-between gap-2">
          <span className="truncate">AI Draw: {aiAssistError}</span>
          <button
            onClick={onRefreshAiAssist}
            className="text-rose-200 underline hover:text-white shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Chart Body: Left Vertical Drawing Rail + Interactive Canvas */}
      <div className="relative flex flex-1 w-full min-h-[380px] overflow-hidden">
        {/* Left Slim Drawing Toolbar */}
        <div className="w-9 bg-[#0b101c] border-r border-slate-800/90 flex flex-col items-center py-1.5 gap-1 shrink-0 z-10">
          {[
            { id: 'select' as const, icon: MousePointer2, label: 'Cursor / Pan (Esc)' },
            { id: 'trendline' as const, icon: GitCommitHorizontal, label: 'Trendline (2 clicks)' },
            { id: 'hline' as const, icon: Minus, label: 'Horizontal Support / Resistance' },
            { id: 'fib' as const, icon: AlignJustify, label: 'Fibonacci Retracement' },
            { id: 'zone' as const, icon: Square, label: 'Supply / Demand Zone' },
            { id: 'channel' as const, icon: Sliders, label: 'Parallel Channel' },
          ].map(tool => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                onClick={() => {
                  setDraftStart(null);
                  setDraftDrawing(null);
                  setActiveTool(tool.id);
                }}
                title={tool.label}
                className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}

          <div className="w-5 border-t border-slate-800 my-0.5" />

          {/* Magnet Snap to OHLC */}
          <button
            onClick={() => setMagnetEnabled(v => !v)}
            title={magnetEnabled ? 'Magnet Snap ON (snaps to candle OHLC)' : 'Magnet Snap OFF'}
            className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${
              magnetEnabled
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800/80'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>

          {/* Undo last manual drawing */}
          <button
            onClick={handleUndoManual}
            disabled={manualDrawingsCount === 0}
            title="Undo last manual drawing"
            className="w-7 h-7 flex items-center justify-center rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 disabled:opacity-30 disabled:pointer-events-none transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>

          {/* Delete selected or clear manual drawings */}
          <button
            onClick={() => {
              if (selectedDrawingId) {
                onDeleteDrawing(selectedDrawingId);
                setSelectedDrawingId(null);
              } else {
                onClearDrawings('manual');
              }
            }}
            disabled={!selectedDrawingId && manualDrawingsCount === 0}
            title={selectedDrawingId ? 'Delete selected drawing (Del)' : 'Clear manual drawings'}
            className="w-7 h-7 flex items-center justify-center rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 disabled:opacity-30 disabled:pointer-events-none transition-colors mt-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Interactive Canvas */}
        <div
          className={`relative flex-1 h-full overflow-hidden touch-none ${
            activeTool === 'select' ? 'cursor-crosshair' : 'cursor-cell'
          }`}
        >
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            onWheel={handleWheel}
            className="absolute inset-0 w-full h-full block"
          />

          {/* Compact Minimalist Legend at Bottom-Left */}
          <div className="absolute bottom-8 left-2.5 text-[9.5px] font-mono text-slate-400 flex items-center gap-2.5 pointer-events-none bg-[#0a0e17]/70 px-1.5 py-0.5 rounded">
            {chartSettings.showConeOfUncertainty && (
              <span className="flex items-center gap-1 text-blue-300/90">
                <span className="w-3 border-t border-dashed border-blue-500 inline-block" />
                Forecast
              </span>
            )}
            {chartSettings.showEma9 && <span className="text-sky-400">EMA9</span>}
            {chartSettings.showEma21 && <span className="text-amber-400">EMA21</span>}
            {chartSettings.showSma20 && <span className="text-pink-400">SMA20</span>}
            {chartSettings.showVwap && <span className="text-violet-400">VWAP</span>}
            {chartSettings.showSupertrend && <span className="text-emerald-400">ST</span>}
            {chartSettings.showPredictedOverlapMarkers && (
              <span className="text-cyan-300">Pred◆</span>
            )}
            {chartSettings.showPredictionDeltaDottedLines && (
              <span>
                <span className="text-cyan-400">Δ+</span>/<span className="text-orange-400">Δ-</span>
              </span>
            )}
            {aiAssistEnabled && (
              <span className="text-violet-300">AI Levels</span>
            )}
          </div>
        </div>
      </div>

      {/* Rendering Options & Overlays Modal */}
      <ChartRenderSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        settings={chartSettings}
        onUpdateSettings={onUpdateSettings}
        onResetScale={resetView}
      />
    </div>
  );
};
