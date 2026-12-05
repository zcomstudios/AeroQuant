import { Candle, ChartDrawing } from '../types/trading';

const FIB_LEVELS = [
  { ratio: 0, label: '0.0%', color: '#94a3b8' },
  { ratio: 0.236, label: '23.6%', color: '#38bdf8' },
  { ratio: 0.382, label: '38.2%', color: '#22d3ee' },
  { ratio: 0.5, label: '50.0%', color: '#f59e0b' },
  { ratio: 0.618, label: '61.8%', color: '#10b981' },
  { ratio: 0.786, label: '78.6%', color: '#a78bfa' },
  { ratio: 1, label: '100%', color: '#94a3b8' },
];

/**
 * Maps a timestamp to a continuous slot index relative to the loaded candles array.
 */
export function timestampToSlot(
  timestamp: number,
  candles: Candle[],
  stepMs: number
): number {
  if (candles.length === 0) return 0;
  const firstTs = candles[0].timestamp;
  const lastIdx = candles.length - 1;
  const lastTs = candles[lastIdx].timestamp;

  if (timestamp <= firstTs) {
    return (timestamp - firstTs) / stepMs;
  }
  if (timestamp >= lastTs) {
    return lastIdx + (timestamp - lastTs) / stepMs;
  }

  // Binary search for bracketing candles
  let lo = 0;
  let hi = lastIdx;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const midTs = candles[mid].timestamp;
    if (midTs === timestamp) return mid;
    if (midTs < timestamp) lo = mid + 1;
    else hi = mid - 1;
  }

  const left = Math.max(0, hi);
  const right = Math.min(lastIdx, lo);
  if (left === right) return left;
  const span = candles[right].timestamp - candles[left].timestamp || stepMs;
  return left + (timestamp - candles[left].timestamp) / span;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(96, 165, 250, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function drawChartDrawings(
  ctx: CanvasRenderingContext2D,
  drawings: ChartDrawing[],
  draftDrawing: ChartDrawing | null,
  selectedId: string | null,
  candles: Candle[],
  stepMs: number,
  getX: (slot: number) => number,
  getY: (price: number) => number,
  chartWidth: number,
  chartHeight: number,
  rightAxisWidth: number,
  precision: number
): void {
  const all = draftDrawing ? [...drawings, draftDrawing] : drawings;
  if (all.length === 0 || candles.length === 0) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, chartWidth + rightAxisWidth, chartHeight);
  ctx.clip();

  for (const d of all) {
    const isDraft = draftDrawing?.id === d.id;
    const isSelected = selectedId === d.id;
    const isAi = d.source === 'ai';

    const s1 = timestampToSlot(d.points[0].timestamp, candles, stepMs);
    const s2 = timestampToSlot(d.points[1].timestamp, candles, stepMs);
    const x1 = getX(s1);
    const y1 = getY(d.points[0].price);
    const x2 = getX(s2);
    const y2 = getY(d.points[1].price);

    const baseColor = d.color || '#60a5fa';

    ctx.save();
    // Clip main drawing strokes inside plot area (excluding right price axis)
    ctx.beginPath();
    ctx.rect(0, 0, chartWidth, chartHeight);
    ctx.clip();

    if (d.tool === 'hline') {
      ctx.strokeStyle = isSelected ? '#ffffff' : baseColor;
      ctx.lineWidth = isSelected ? 1.8 : isAi ? 1.25 : 1.4;
      ctx.setLineDash(isAi ? [5, 4] : isDraft ? [3, 3] : [6, 3]);
      ctx.beginPath();
      ctx.moveTo(0, y1);
      ctx.lineTo(chartWidth, y1);
      ctx.stroke();
      ctx.setLineDash([]);

      // Quiet inline label on the left of the level
      const text = `${isAi ? 'AI · ' : ''}${d.label || 'Level'}`;
      ctx.font = '9px "JetBrains Mono", monospace';
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(10, 14, 23, 0.82)';
      ctx.fillRect(8, y1 - 14, tw + 8, 12);
      ctx.fillStyle = baseColor;
      ctx.textAlign = 'left';
      ctx.fillText(text, 12, y1 - 5);
    } else if (d.tool === 'trendline') {
      ctx.strokeStyle = isSelected ? '#ffffff' : baseColor;
      ctx.lineWidth = isSelected ? 2 : isAi ? 1.5 : 1.75;
      ctx.setLineDash(isDraft ? [4, 3] : isAi ? [6, 3] : []);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Subtle forward ray extension for AI trendlines
      if (isAi && Math.abs(x2 - x1) > 4) {
        const slope = (y2 - y1) / (x2 - x1);
        const extX = Math.min(chartWidth, x2 + 120);
        const extY = y2 + slope * (extX - x2);
        ctx.strokeStyle = hexToRgba(baseColor, 0.35);
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(extX, extY);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Anchor handles
      for (const [ax, ay] of [
        [x1, y1],
        [x2, y2],
      ]) {
        ctx.fillStyle = '#0a0e17';
        ctx.strokeStyle = isSelected ? '#ffffff' : baseColor;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(ax, ay, isSelected ? 4 : 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (d.label) {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2 - 7;
        const tag = `${isAi ? 'AI · ' : ''}${d.label}`;
        ctx.font = '9px "JetBrains Mono", monospace';
        const tw = ctx.measureText(tag).width;
        ctx.fillStyle = 'rgba(10, 14, 23, 0.85)';
        ctx.fillRect(mx - tw / 2 - 4, my - 9, tw + 8, 12);
        ctx.fillStyle = baseColor;
        ctx.textAlign = 'center';
        ctx.fillText(tag, mx, my);
      }
    } else if (d.tool === 'zone') {
      const left = Math.min(x1, x2);
      const right = Math.max(x1, x2, left + 12);
      const top = Math.min(y1, y2);
      const bottom = Math.max(y1, y2, top + 4);
      const w = right - left;
      const h = bottom - top;

      ctx.fillStyle = hexToRgba(baseColor, isSelected ? 0.18 : 0.11);
      ctx.fillRect(left, top, w, h);

      ctx.strokeStyle = hexToRgba(baseColor, isSelected ? 0.95 : 0.55);
      ctx.lineWidth = isSelected ? 1.5 : 1;
      ctx.setLineDash(isAi ? [4, 3] : isDraft ? [3, 3] : []);
      ctx.strokeRect(left, top, w, h);
      ctx.setLineDash([]);

      const pHi = Math.max(d.points[0].price, d.points[1].price);
      const pLo = Math.min(d.points[0].price, d.points[1].price);
      const pct = pLo > 0 ? (((pHi - pLo) / pLo) * 100).toFixed(2) : '0.00';
      const labelText = `${isAi ? 'AI · ' : ''}${d.label || 'Zone'} (${pct}%)`;
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.fillStyle = baseColor;
      ctx.textAlign = 'left';
      ctx.fillText(labelText, left + 5, top + 11);
    } else if (d.tool === 'fib') {
      const left = Math.min(x1, x2);
      const right = Math.max(x1, x2, left + 60);
      const pStart = d.points[0].price;
      const pEnd = d.points[1].price;
      const diff = pEnd - pStart;

      // Guide diagonal
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < FIB_LEVELS.length; i++) {
        const lvl = FIB_LEVELS[i];
        const price = pEnd - diff * lvl.ratio;
        const y = getY(price);

        // Subtle shading between golden pocket (0.5 - 0.618) and inner bands
        if (i > 0) {
          const prevPrice = pEnd - diff * FIB_LEVELS[i - 1].ratio;
          const prevY = getY(prevPrice);
          const isGolden = lvl.ratio === 0.618;
          ctx.fillStyle = hexToRgba(lvl.color, isGolden ? 0.09 : 0.03);
          ctx.fillRect(left, Math.min(prevY, y), right - left, Math.abs(y - prevY));
        }

        ctx.strokeStyle = hexToRgba(lvl.color, isSelected ? 0.95 : 0.65);
        ctx.lineWidth = lvl.ratio === 0.618 || lvl.ratio === 0.5 ? 1.2 : 0.85;
        ctx.setLineDash(lvl.ratio === 0 || lvl.ratio === 1 ? [] : [3, 3]);
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = '8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = lvl.color;
        ctx.textAlign = 'left';
        ctx.fillText(`${lvl.label} · ${price.toFixed(precision)}`, left + 4, y - 2.5);
      }

      if (d.label) {
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'right';
        ctx.fillText(`${isAi ? 'AI · ' : ''}${d.label}`, right - 4, Math.min(y1, y2) - 4);
      }
    } else if (d.tool === 'channel') {
      const offset = d.channelOffset ?? (d.points[1].price - d.points[0].price) * 0.45 + d.points[0].price * 0.004;
      const y1b = getY(d.points[0].price + offset);
      const y2b = getY(d.points[1].price + offset);

      // Fill between parallel lines
      ctx.fillStyle = hexToRgba(baseColor, isSelected ? 0.14 : 0.07);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2, y2b);
      ctx.lineTo(x1, y1b);
      ctx.closePath();
      ctx.fill();

      // Outer rails
      ctx.strokeStyle = isSelected ? '#ffffff' : baseColor;
      ctx.lineWidth = isSelected ? 1.8 : 1.3;
      ctx.setLineDash(isDraft ? [3, 3] : isAi ? [5, 3] : []);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.moveTo(x1, y1b);
      ctx.lineTo(x2, y2b);
      ctx.stroke();

      // Centerline
      ctx.strokeStyle = hexToRgba(baseColor, 0.45);
      ctx.lineWidth = 0.85;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, (y1 + y1b) / 2);
      ctx.lineTo(x2, (y2 + y2b) / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    // Right price-axis tag for horizontal lines
    if (d.tool === 'hline' && y1 >= 6 && y1 <= chartHeight - 6) {
      ctx.fillStyle = baseColor;
      ctx.fillRect(chartWidth, y1 - 8, rightAxisWidth, 16);
      ctx.fillStyle = '#070a12';
      ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(d.points[0].price.toFixed(precision), chartWidth + 5, y1 + 3);
    }
  }

  ctx.restore();
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Returns the topmost drawing hit within pixel threshold, or null.
 */
export function hitTestDrawing(
  px: number,
  py: number,
  drawings: ChartDrawing[],
  candles: Candle[],
  stepMs: number,
  getX: (slot: number) => number,
  getY: (price: number) => number,
  threshold: number = 8
): ChartDrawing | null {
  for (let i = drawings.length - 1; i >= 0; i--) {
    const d = drawings[i];
    const x1 = getX(timestampToSlot(d.points[0].timestamp, candles, stepMs));
    const y1 = getY(d.points[0].price);
    const x2 = getX(timestampToSlot(d.points[1].timestamp, candles, stepMs));
    const y2 = getY(d.points[1].price);

    if (d.tool === 'hline') {
      if (Math.abs(py - y1) <= threshold) return d;
    } else if (d.tool === 'trendline') {
      if (pointToSegmentDist(px, py, x1, y1, x2, y2) <= threshold) return d;
    } else if (d.tool === 'zone' || d.tool === 'fib') {
      const left = Math.min(x1, x2) - 4;
      const right = Math.max(x1, x2) + 4;
      const top = Math.min(y1, y2) - 4;
      const bottom = Math.max(y1, y2) + 4;
      if (px >= left && px <= right && py >= top && py <= bottom) return d;
    } else if (d.tool === 'channel') {
      const offset = d.channelOffset ?? (d.points[1].price - d.points[0].price) * 0.45 + d.points[0].price * 0.004;
      const y1b = getY(d.points[0].price + offset);
      const y2b = getY(d.points[1].price + offset);
      if (
        pointToSegmentDist(px, py, x1, y1, x2, y2) <= threshold ||
        pointToSegmentDist(px, py, x1, y1b, x2, y2b) <= threshold
      ) {
        return d;
      }
    }
  }
  return null;
}
