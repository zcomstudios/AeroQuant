import { AiDrawingAnalysis, Candle, DrawingToolType, OrderBookData, Timeframe } from '../types/trading';

export interface LiveTickerResponse {
  source: string;
  price: number;
  change24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
}

export interface LiveKlinesResponse {
  source: string;
  candles: Candle[];
}

async function parseJsonResponse<T>(res: Response, fallbackLabel: string): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  const trimmed = text.trim();
  const looksLikeHtml =
    trimmed.startsWith('<!') ||
    trimmed.startsWith('<html') ||
    contentType.includes('text/html');

  if (looksLikeHtml) {
    if (res.status === 504 || res.status === 408) {
      throw new Error(`${fallbackLabel} timed out (${res.status}). Click Retry.`);
    }
    if (res.status === 502 || res.status === 503) {
      throw new Error(`${fallbackLabel} temporarily unavailable (${res.status}). Click Retry.`);
    }
    throw new Error(`${fallbackLabel} received a non-JSON response (${res.status}). Click Retry.`);
  }

  let data: unknown;
  try {
    data = trimmed ? JSON.parse(trimmed) : {};
  } catch {
    throw new Error(`${fallbackLabel} returned invalid data (${res.status}).`);
  }

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `${fallbackLabel} failed (${res.status}).`;
    throw new Error(errMsg);
  }

  return data as T;
}

export async function fetchLiveKlines(
  pairId: string,
  timeframe: Timeframe,
  limit: number = 110
): Promise<LiveKlinesResponse> {
  const params = new URLSearchParams({
    pairId,
    timeframe,
    limit: String(limit),
  });
  const res = await fetch(`/api/market/klines?${params.toString()}`);
  return parseJsonResponse<LiveKlinesResponse>(res, 'Live candles');
}

export async function fetchLiveTicker(pairId: string): Promise<LiveTickerResponse> {
  const params = new URLSearchParams({ pairId });
  const res = await fetch(`/api/market/ticker?${params.toString()}`);
  return parseJsonResponse<LiveTickerResponse>(res, 'Live ticker');
}

export async function fetchLiveOrderBook(
  pairId: string
): Promise<OrderBookData & { source: string }> {
  const params = new URLSearchParams({ pairId });
  const res = await fetch(`/api/market/depth?${params.toString()}`);
  return parseJsonResponse<OrderBookData & { source: string }>(res, 'Live order book');
}

export async function requestAiChartDrawings(params: {
  symbol: string;
  timeframe: Timeframe;
  candles: Candle[];
  requestedTools?: Exclude<DrawingToolType, 'select'>[];
  signal?: AbortSignal;
}): Promise<AiDrawingAnalysis> {
  const recent = params.candles.slice(-110);
  const res = await fetch('/api/ai/drawings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      symbol: params.symbol,
      timeframe: params.timeframe,
      candles: recent,
      requestedTools: params.requestedTools ?? ['trendline', 'hline', 'fib', 'zone'],
    }),
  });
  return parseJsonResponse<AiDrawingAnalysis>(res, 'AI drawing analysis');
}
