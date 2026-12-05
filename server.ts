import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '256kb' }));

// Strict allowlists for external market data proxies
const ALLOWED_PAIRS: Record<
  string,
  { binance: string; coinbase: string; kraken: string }
> = {
  'BTC-USDT': { binance: 'BTCUSDT', coinbase: 'BTC-USD', kraken: 'XBTUSDT' },
  'ETH-USDT': { binance: 'ETHUSDT', coinbase: 'ETH-USD', kraken: 'ETHUSDT' },
  'SOL-USDT': { binance: 'SOLUSDT', coinbase: 'SOL-USD', kraken: 'SOLUSDT' },
  'AVAX-USDT': { binance: 'AVAXUSDT', coinbase: 'AVAX-USD', kraken: 'AVAXUSDT' },
  'LINK-USDT': { binance: 'LINKUSDT', coinbase: 'LINK-USD', kraken: 'LINKUSDT' },
  'DOGE-USDT': { binance: 'DOGEUSDT', coinbase: 'DOGE-USD', kraken: 'DOGEUSDT' },
};

const BINANCE_INTERVALS: Record<string, string> = {
  '1s': '1s',
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1h': '1h',
  '4h': '4h',
  '1D': '1d',
};

const COINBASE_GRANULARITY: Record<string, number> = {
  '1s': 60, // Coinbase minimum candle granularity is 60s
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 21600, // 6h closest native on Coinbase Exchange
  '1D': 86400,
};

const KRAKEN_INTERVALS: Record<string, number> = {
  '1s': 1,
  '1m': 1,
  '5m': 5,
  '15m': 15,
  '1h': 60,
  '4h': 240,
  '1D': 1440,
};

const ALLOWED_DRAWING_TOOLS = new Set([
  'trendline',
  'hline',
  'fib',
  'zone',
  'channel',
]);

async function fetchJsonWithTimeout(url: string, timeoutMs = 5500): Promise<unknown> {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'AeroQuantTerminal/2.0',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// 1. Real-Time Market Data Proxy Routes (Public Exchange Feeds, No Keys Needed)
//    Tries Binance.US -> Binance Global -> Kraken -> Coinbase for broad region support
// ---------------------------------------------------------------------------

app.get('/api/market/klines', async (req, res) => {
  const pairId = String(req.query.pairId || 'BTC-USDT');
  const timeframe = String(req.query.timeframe || '1m');
  const rawLimit = Number(req.query.limit || 110);
  const limit = Math.max(20, Math.min(200, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 110));

  const pairConfig = ALLOWED_PAIRS[pairId];
  if (!pairConfig) {
    return res.status(400).json({ error: 'Unsupported trading pair.' });
  }
  const binanceInterval = BINANCE_INTERVALS[timeframe];
  if (!binanceInterval) {
    return res.status(400).json({ error: 'Unsupported timeframe.' });
  }

  const errors: string[] = [];

  // 1) Try Binance.US (accessible from US cloud regions)
  if (timeframe !== '1s') {
    try {
      const url = `https://api.binance.us/api/v3/klines?symbol=${pairConfig.binance}&interval=${binanceInterval}&limit=${limit}`;
      const data = (await fetchJsonWithTimeout(url)) as unknown[][];
      if (Array.isArray(data) && data.length > 0) {
        const candles = data.map(row => ({
          timestamp: Number(row[0]),
          open: Number(row[1]),
          high: Number(row[2]),
          low: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[5]),
        }));
        return res.json({ source: 'Binance.US', candles });
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Binance.US error');
    }
  }

  // 2) Try Binance Global (supports 1s natively)
  try {
    const url = `https://api.binance.com/api/v3/klines?symbol=${pairConfig.binance}&interval=${binanceInterval}&limit=${limit}`;
    const data = (await fetchJsonWithTimeout(url)) as unknown[][];
    if (Array.isArray(data) && data.length > 0) {
      const candles = data.map(row => ({
        timestamp: Number(row[0]),
        open: Number(row[1]),
        high: Number(row[2]),
        low: Number(row[3]),
        close: Number(row[4]),
        volume: Number(row[5]),
      }));
      return res.json({ source: 'Binance', candles });
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Binance error');
  }

  // 3) Try Kraken Public OHLC
  try {
    const kInterval = KRAKEN_INTERVALS[timeframe] ?? 1;
    const url = `https://api.kraken.com/0/public/OHLC?pair=${pairConfig.kraken}&interval=${kInterval}`;
    const data = (await fetchJsonWithTimeout(url)) as {
      error?: string[];
      result?: Record<string, unknown[][]>;
    };
    if (data.result) {
      const key = Object.keys(data.result).find(k => k !== 'last');
      if (key && Array.isArray(data.result[key])) {
        const rows = data.result[key].slice(-limit);
        const candles = rows.map(row => ({
          timestamp: Number(row[0]) * 1000,
          open: Number(row[1]),
          high: Number(row[2]),
          low: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[6]),
        }));
        return res.json({ source: 'Kraken', candles });
      }
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Kraken error');
  }

  // 4) Try Coinbase Exchange Public Candles
  try {
    const gran = COINBASE_GRANULARITY[timeframe] ?? 60;
    const url = `https://api.exchange.coinbase.com/products/${pairConfig.coinbase}/candles?granularity=${gran}`;
    const data = (await fetchJsonWithTimeout(url)) as number[][];
    if (Array.isArray(data) && data.length > 0) {
      // Coinbase returns [time, low, high, open, close, volume] in descending order
      const candles = data
        .slice(0, limit)
        .reverse()
        .map(row => ({
          timestamp: Number(row[0]) * 1000,
          low: Number(row[1]),
          high: Number(row[2]),
          open: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[5]),
        }));
      return res.json({ source: 'Coinbase', candles });
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Coinbase error');
  }

  return res.status(502).json({
    error: `Unable to reach live exchange candle feeds (${errors.join('; ')})`,
  });
});

app.get('/api/market/ticker', async (req, res) => {
  const pairId = String(req.query.pairId || 'BTC-USDT');
  const pairConfig = ALLOWED_PAIRS[pairId];
  if (!pairConfig) {
    return res.status(400).json({ error: 'Unsupported trading pair.' });
  }

  // 1) Binance.US
  for (const host of ['api.binance.us', 'api.binance.com']) {
    try {
      const url = `https://${host}/api/v3/ticker/24hr?symbol=${pairConfig.binance}`;
      const d = (await fetchJsonWithTimeout(url, 4000)) as Record<string, string>;
      if (d && d.lastPrice) {
        return res.json({
          source: host === 'api.binance.us' ? 'Binance.US' : 'Binance',
          price: Number(d.lastPrice),
          change24h: Number(d.priceChangePercent),
          high24h: Number(d.highPrice),
          low24h: Number(d.lowPrice),
          volume24h: Number(d.quoteVolume),
        });
      }
    } catch {
      // continue to fallback
    }
  }

  // 2) Coinbase stats + ticker
  try {
    const stats = (await fetchJsonWithTimeout(
      `https://api.exchange.coinbase.com/products/${pairConfig.coinbase}/stats`,
      4000
    )) as Record<string, string>;
    const last = Number(stats.last);
    const open = Number(stats.open);
    const change24h = open > 0 ? ((last - open) / open) * 100 : 0;
    return res.json({
      source: 'Coinbase',
      price: last,
      change24h: +change24h.toFixed(2),
      high24h: Number(stats.high),
      low24h: Number(stats.low),
      volume24h: Number(stats.volume) * last,
    });
  } catch {
    // continue
  }

  // 3) Kraken ticker
  try {
    const data = (await fetchJsonWithTimeout(
      `https://api.kraken.com/0/public/Ticker?pair=${pairConfig.kraken}`,
      4000
    )) as { result?: Record<string, { c: string[]; h: string[]; l: string[]; v: string[]; o: string }> };
    if (data.result) {
      const key = Object.keys(data.result)[0];
      const t = data.result[key];
      const last = Number(t.c[0]);
      const open = Number(t.o);
      return res.json({
        source: 'Kraken',
        price: last,
        change24h: open > 0 ? +(((last - open) / open) * 100).toFixed(2) : 0,
        high24h: Number(t.h[1]),
        low24h: Number(t.l[1]),
        volume24h: Number(t.v[1]) * last,
      });
    }
  } catch {
    // exhausted
  }

  return res.status(502).json({ error: 'Unable to fetch live ticker.' });
});

app.get('/api/market/depth', async (req, res) => {
  const pairId = String(req.query.pairId || 'BTC-USDT');
  const pairConfig = ALLOWED_PAIRS[pairId];
  if (!pairConfig) {
    return res.status(400).json({ error: 'Unsupported trading pair.' });
  }

  const formatBook = (
    rawBids: [string | number, string | number][],
    rawAsks: [string | number, string | number][],
    source: string
  ) => {
    let bidTotal = 0;
    const bids = rawBids.slice(0, 9).map(([p, s]) => {
      const price = Number(p);
      const size = Number(s);
      bidTotal += size;
      return { price, size: +size.toFixed(4), total: +bidTotal.toFixed(4) };
    });
    let askTotal = 0;
    const asks = rawAsks.slice(0, 9).map(([p, s]) => {
      const price = Number(p);
      const size = Number(s);
      askTotal += size;
      return { price, size: +size.toFixed(4), total: +askTotal.toFixed(4) };
    });
    const bestBid = bids[0]?.price ?? 0;
    const bestAsk = asks[0]?.price ?? 0;
    const spread = Math.max(0, bestAsk - bestBid);
    const mid = (bestAsk + bestBid) / 2 || 1;
    return {
      source,
      bids,
      asks,
      spread,
      spreadPct: +((spread / mid) * 100).toFixed(4),
    };
  };

  for (const host of ['api.binance.us', 'api.binance.com']) {
    try {
      const d = (await fetchJsonWithTimeout(
        `https://${host}/api/v3/depth?symbol=${pairConfig.binance}&limit=10`,
        4000
      )) as { bids: [string, string][]; asks: [string, string][] };
      if (d?.bids?.length && d?.asks?.length) {
        return res.json(formatBook(d.bids, d.asks, host === 'api.binance.us' ? 'Binance.US' : 'Binance'));
      }
    } catch {
      // continue
    }
  }

  try {
    const d = (await fetchJsonWithTimeout(
      `https://api.exchange.coinbase.com/products/${pairConfig.coinbase}/book?level=2`,
      4000
    )) as { bids: [string, string, number][]; asks: [string, string, number][] };
    if (d?.bids?.length && d?.asks?.length) {
      return res.json(
        formatBook(
          d.bids.map(([p, s]) => [p, s]),
          d.asks.map(([p, s]) => [p, s]),
          'Coinbase'
        )
      );
    }
  } catch {
    // exhausted
  }

  return res.status(502).json({ error: 'Unable to fetch live order book.' });
});

// ---------------------------------------------------------------------------
// 2. AI-Assisted Chart Drawing Endpoint (Gemini API, Server-Side Only)
// ---------------------------------------------------------------------------

interface IncomingCandle {
  index: number;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 22000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableGeminiError(err: unknown): { status: number; message: string } {
  if (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) {
    return { status: 504, message: 'AI analysis timed out. Please retry.' };
  }
  const raw = err instanceof Error ? err.message : 'AI analysis failed.';
  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; message?: string; status?: string };
    };
    const code = parsed?.error?.code;
    const msg = parsed?.error?.message;
    if (msg) {
      if (code === 503) {
        return { status: 503, message: 'AI model is temporarily busy. Click Retry in a moment.' };
      }
      if (code === 429) {
        return { status: 429, message: 'AI rate limit reached. Please wait a moment and retry.' };
      }
      return { status: code && code >= 400 && code < 600 ? code : 502, message: msg };
    }
  } catch {
    // Not a JSON-encoded SDK error string
  }
  if (/503|UNAVAILABLE|high demand/i.test(raw)) {
    return { status: 503, message: 'AI model is temporarily busy. Click Retry in a moment.' };
  }
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(raw)) {
    return { status: 429, message: 'AI rate limit reached. Please wait a moment and retry.' };
  }
  if (/timed? ?out|abort/i.test(raw)) {
    return { status: 504, message: 'AI analysis timed out. Please retry.' };
  }
  return { status: 502, message: raw.slice(0, 180) };
}

app.post('/api/ai/drawings', async (req, res) => {
  const { symbol, timeframe, candles, requestedTools } = req.body ?? {};

  if (typeof symbol !== 'string' || symbol.length > 24) {
    return res.status(400).json({ error: 'Invalid symbol.' });
  }
  if (typeof timeframe !== 'string' || !BINANCE_INTERVALS[timeframe]) {
    return res.status(400).json({ error: 'Invalid timeframe.' });
  }
  if (!Array.isArray(candles) || candles.length < 15 || candles.length > 150) {
    return res.status(400).json({ error: 'Expected 15 to 150 valid candles.' });
  }

  const sanitizedCandles: IncomingCandle[] = [];
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (
      !c ||
      !Number.isFinite(Number(c.timestamp)) ||
      !Number.isFinite(Number(c.open)) ||
      !Number.isFinite(Number(c.high)) ||
      !Number.isFinite(Number(c.low)) ||
      !Number.isFinite(Number(c.close))
    ) {
      return res.status(400).json({ error: `Invalid candle at index ${i}.` });
    }
    sanitizedCandles.push({
      index: i,
      timestamp: Number(c.timestamp),
      open: Number(c.open),
      high: Number(c.high),
      low: Number(c.low),
      close: Number(c.close),
      volume: Number.isFinite(Number(c.volume)) ? Number(c.volume) : 0,
    });
  }

  const tools: string[] = Array.isArray(requestedTools)
    ? requestedTools.filter(t => typeof t === 'string' && ALLOWED_DRAWING_TOOLS.has(t))
    : ['trendline', 'hline', 'fib', 'zone'];

  if (tools.length === 0) {
    return res.status(400).json({ error: 'Select at least one drawing tool.' });
  }

  // Extract local swing highs/lows (fractal pivots) to give Gemini exact candidate anchor points
  const pivots: { index: number; type: 'HIGH' | 'LOW'; price: number }[] = [];
  const win = 3;
  for (let i = win; i < sanitizedCandles.length - win; i++) {
    const cur = sanitizedCandles[i];
    let isHigh = true;
    let isLow = true;
    for (let j = i - win; j <= i + win; j++) {
      if (j === i) continue;
      if (sanitizedCandles[j].high > cur.high) isHigh = false;
      if (sanitizedCandles[j].low < cur.low) isLow = false;
    }
    if (isHigh) pivots.push({ index: i, type: 'HIGH', price: cur.high });
    if (isLow) pivots.push({ index: i, type: 'LOW', price: cur.low });
  }

  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
    });
  }

  const compactSummary = sanitizedCandles
    .map(c => `${c.index}:${c.high.toFixed(4)}/${c.low.toFixed(4)}/${c.close.toFixed(4)}`)
    .join(' ');

  const pivotText = pivots
    .map(p => `${p.type}@idx${p.index}=${p.price.toFixed(4)}`)
    .join(', ');

  const prompt = `You are a senior quantitative technical analyst.
Analyze ${symbol} (${timeframe} timeframe) over ${sanitizedCandles.length} candles (indices 0 to ${sanitizedCandles.length - 1}, latest index is ${sanitizedCandles.length - 1}).

Detected swing pivots (HIGH/LOW @ index = price):
${pivotText || 'Use extreme highs and lows from candles.'}

Candles (idx:high/low/close):
${compactSummary}

Allowed drawing tools: ${tools.join(', ')}

Return 4 to 6 high-conviction, non-cluttered technical drawings anchored precisely to real pivot indices and prices from the data above:
- For "trendline": connect two clean swing lows (ascending support) or two clean swing highs (descending resistance). Ensure startIndex < endIndex.
- For "hline": place key horizontal Support or Resistance levels at major price clusters or pivots (startIndex = pivot index, endIndex = ${sanitizedCandles.length - 1}, startPrice = endPrice).
- For "fib": anchor a single primary Fibonacci retracement from the most significant recent swing low to swing high (or high to low). Ensure startIndex < endIndex and prices match exact candle high/low.
- For "zone": highlight 1 key supply or demand zone (startIndex near pivot, endIndex = ${sanitizedCandles.length - 1}, startPrice = upper bound, endPrice = lower bound).
- For "channel": parallel trend channel connecting two swing lows/highs with channelOffset as a positive or negative price delta to the opposite boundary.

Keep labels ultra-concise (2-3 words max, e.g. "Key Support", "Rising Trend", "Swing Fib", "Demand Zone").
Keep reason concise (under 14 words).`;

  // Abort well before the upstream 60s gateway timeout so the client always receives JSON
  const timeoutSignal = AbortSignal.timeout(22000);
  const clientAbortController = new AbortController();
  const onClientClose = () => {
    if (!res.writableEnded) clientAbortController.abort();
  };
  res.on('close', onClientClose);

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        abortSignal: AbortSignal.any([timeoutSignal, clientAbortController.signal]),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bias: {
              type: Type.STRING,
              description: 'Overall technical bias: BULLISH, BEARISH, or NEUTRAL',
            },
            summary: {
              type: Type.STRING,
              description: 'One concise sentence summarizing key market structure.',
            },
            drawings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  tool: {
                    type: Type.STRING,
                    description: 'One of: trendline, hline, fib, zone, channel',
                  },
                  startIndex: { type: Type.INTEGER },
                  startPrice: { type: Type.NUMBER },
                  endIndex: { type: Type.INTEGER },
                  endPrice: { type: Type.NUMBER },
                  channelOffset: { type: Type.NUMBER },
                  label: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  sentiment: {
                    type: Type.STRING,
                    description: 'BULLISH, BEARISH, or NEUTRAL',
                  },
                },
                required: ['tool', 'startIndex', 'startPrice', 'endIndex', 'endPrice', 'label', 'reason'],
              },
            },
          },
          required: ['bias', 'summary', 'drawings'],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return res.status(502).json({ error: 'AI returned an empty analysis response.' });
    }

    const cleanedText = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');

    const parsed = JSON.parse(cleanedText) as {
      bias?: string;
      summary?: string;
      drawings?: Array<{
        tool: string;
        startIndex: number;
        startPrice: number;
        endIndex: number;
        endPrice: number;
        channelOffset?: number;
        label: string;
        reason: string;
        sentiment?: string;
      }>;
    };

    const maxIdx = sanitizedCandles.length - 1;
    const minP = Math.min(...sanitizedCandles.map(c => c.low)) * 0.92;
    const maxP = Math.max(...sanitizedCandles.map(c => c.high)) * 1.08;

    const validatedDrawings = (parsed.drawings || [])
      .filter(d => d && ALLOWED_DRAWING_TOOLS.has(d.tool))
      .slice(0, 8)
      .map((d, idx) => {
        const sIdx = Math.max(0, Math.min(maxIdx, Math.round(Number(d.startIndex) || 0)));
        const eIdx = Math.max(0, Math.min(maxIdx, Math.round(Number(d.endIndex) || maxIdx)));
        const clampPrice = (v: number) => Math.max(minP, Math.min(maxP, Number(v) || sanitizedCandles[sIdx].close));
        const sPrice = clampPrice(d.startPrice);
        const ePrice = d.tool === 'hline' ? sPrice : clampPrice(d.endPrice);

        const sentiment = d.sentiment === 'BULLISH' || d.sentiment === 'BEARISH' ? d.sentiment : 'NEUTRAL';
        let color = '#a78bfa'; // violet default for AI
        if (d.tool === 'hline') color = sentiment === 'BULLISH' ? '#10b981' : sentiment === 'BEARISH' ? '#f43f5e' : '#38bdf8';
        else if (d.tool === 'trendline') color = sentiment === 'BULLISH' ? '#34d399' : sentiment === 'BEARISH' ? '#fb7185' : '#60a5fa';
        else if (d.tool === 'fib') color = '#f59e0b';
        else if (d.tool === 'zone') color = sentiment === 'BULLISH' ? '#10b981' : '#f43f5e';
        else if (d.tool === 'channel') color = '#38bdf8';

        return {
          id: `ai-${Date.now()}-${idx}`,
          tool: d.tool,
          source: 'ai',
          points: [
            { timestamp: sanitizedCandles[sIdx].timestamp, price: sPrice },
            { timestamp: sanitizedCandles[eIdx].timestamp, price: ePrice },
          ],
          channelOffset: Number.isFinite(Number(d.channelOffset)) ? Number(d.channelOffset) : undefined,
          color,
          label: String(d.label || d.tool.toUpperCase()).slice(0, 28),
          reason: String(d.reason || '').slice(0, 120),
          sentiment,
        };
      });

    return res.json({
      bias: parsed.bias || 'NEUTRAL',
      summary: parsed.summary || 'Key structural levels mapped.',
      drawings: validatedDrawings,
    });
  } catch (err) {
    if (res.headersSent || clientAbortController.signal.aborted) {
      return;
    }
    const { status, message } = extractReadableGeminiError(err);
    return res.status(status).json({ error: message });
  } finally {
    res.off('close', onClientClose);
  }
});

// Ensure unknown /api/* routes always return JSON instead of falling through to index.html
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Ensure Express middleware errors (e.g., invalid JSON or payload too large) return JSON on /api/*
app.use(
  (
    err: { status?: number; type?: string; message?: string },
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (req.path.startsWith('/api')) {
      const status = typeof err.status === 'number' ? err.status : 500;
      const message =
        err.type === 'entity.too.large'
          ? 'Request payload too large.'
          : err.message || 'Internal server error.';
      return res.status(status).json({ error: message });
    }
    return next(err);
  }
);

// ---------------------------------------------------------------------------
// 3. Vite Dev Middleware / Static Production Serving
// ---------------------------------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AeroQuant Terminal server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
