import { PredictionDeltaPoint } from '../types/trading';

/**
 * Draws refined cyan/orange vertical dotted lines connecting historical
 * closes to predicted values at corresponding timestamps without cluttering candles.
 */
export function drawPredictionDeltaDottedLines(
  ctx: CanvasRenderingContext2D,
  deltas: PredictionDeltaPoint[],
  getX: (index: number) => number,
  getY: (price: number) => number,
  visibleStart: number,
  visibleEnd: number
): void {
  if (!deltas || deltas.length === 0) return;

  ctx.save();

  for (let i = 0; i < deltas.length; i++) {
    const pt = deltas[i];
    if (pt.candleIndex < visibleStart || pt.candleIndex >= visibleEnd) continue;

    const x = getX(pt.candleIndex);
    const yActual = getY(pt.actualClose);
    const yPredicted = getY(pt.predictedPrice);

    // Skip negligible sub-pixel deltas to keep the canvas clean
    if (Math.abs(yActual - yPredicted) < 2) continue;

    const isUp = pt.direction === 'UP';
    const color = isUp ? 'rgba(34, 211, 238, 0.72)' : 'rgba(249, 115, 22, 0.72)';

    // Subtle crisp vertical dotted vector
    ctx.setLineDash([2, 2.5]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, yActual);
    ctx.lineTo(x, yPredicted);
    ctx.stroke();

    // Minimal horizontal tick cap at predicted value
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x - 2.5, yPredicted);
    ctx.lineTo(x + 2.5, yPredicted);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws clean, unobtrusive diamond markers for historical predicted prices
 * overlapping actual candlesticks.
 */
export function drawPredictedPriceMarkers(
  ctx: CanvasRenderingContext2D,
  deltas: PredictionDeltaPoint[],
  getX: (index: number) => number,
  getY: (price: number) => number,
  visibleStart: number,
  visibleEnd: number
): void {
  if (!deltas || deltas.length === 0) return;

  ctx.save();
  ctx.setLineDash([]);

  for (let i = 0; i < deltas.length; i++) {
    const pt = deltas[i];
    if (pt.candleIndex < visibleStart || pt.candleIndex >= visibleEnd) continue;

    const x = getX(pt.candleIndex);
    const yPredicted = getY(pt.predictedPrice);

    const isUp = pt.direction === 'UP';
    const strokeColor = isUp ? '#22d3ee' : '#f97316';
    const fillColor = isUp ? 'rgba(34, 211, 238, 0.22)' : 'rgba(249, 115, 22, 0.22)';

    const size = 3.2;
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = fillColor;
    ctx.lineWidth = 1.05;

    ctx.beginPath();
    ctx.moveTo(x, yPredicted - size);
    ctx.lineTo(x + size, yPredicted);
    ctx.lineTo(x, yPredicted + size);
    ctx.lineTo(x - size, yPredicted);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
