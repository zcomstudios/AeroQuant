import { Candle, CryptoPair, OrderBookData, Timeframe } from '../types/trading';
import { getTimeframeIntervalMs } from './predictiveModel';

export const SUPPORTED_PAIRS: CryptoPair[] = [
  {
    id: 'BTC-USDT',
    symbol: 'BTC/USDT',
    base: 'BTC',
    quote: 'USDT',
    name: 'Bitcoin',
    price: 67420.5,
    change24h: 3.42,
    high24h: 68150.0,
    low24h: 65110.0,
    volume24h: 1845200000,
    precision: 2,
    tickSize: 0.1,
  },
  {
    id: 'ETH-USDT',
    symbol: 'ETH/USDT',
    base: 'ETH',
    quote: 'USDT',
    name: 'Ethereum',
    price: 3512.8,
    change24h: 4.18,
    high24h: 3560.0,
    low24h: 3370.0,
    volume24h: 940300000,
    precision: 2,
    tickSize: 0.05,
  },
  {
    id: 'SOL-USDT',
    symbol: 'SOL/USDT',
    base: 'SOL',
    quote: 'USDT',
    name: 'Solana',
    price: 182.45,
    change24h: 6.85,
    high24h: 186.2,
    low24h: 170.8,
    volume24h: 620400000,
    precision: 2,
    tickSize: 0.01,
  },
  {
    id: 'AVAX-USDT',
    symbol: 'AVAX/USDT',
    base: 'AVAX',
    quote: 'USDT',
    name: 'Avalanche',
    price: 34.65,
    change24h: -1.25,
    high24h: 36.1,
    low24h: 33.8,
    volume24h: 142100000,
    precision: 2,
    tickSize: 0.01,
  },
  {
    id: 'LINK-USDT',
    symbol: 'LINK/USDT',
    base: 'LINK',
    quote: 'USDT',
    name: 'Chainlink',
    price: 18.22,
    change24h: 2.14,
    high24h: 18.9,
    low24h: 17.5,
    volume24h: 110500000,
    precision: 3,
    tickSize: 0.005,
  },
  {
    id: 'DOGE-USDT',
    symbol: 'DOGE/USDT',
    base: 'DOGE',
    quote: 'USDT',
    name: 'Dogecoin',
    price: 0.1642,
    change24h: 8.74,
    high24h: 0.172,
    low24h: 0.151,
    volume24h: 295000000,
    precision: 4,
    tickSize: 0.0001,
  },
];

export function generateHistoricalCandles(
  basePrice: number,
  timeframe: Timeframe,
  count: number = 100
): Candle[] {
  const stepMs = getTimeframeIntervalMs(timeframe);
  // Quantize current timestamp to clean timeframe interval boundary (e.g. on the hour, 5m, UTC day)
  const now = Math.floor(Date.now() / stepMs) * stepMs;
  const candles: Candle[] = new Array(count);

  // Volatility factor calibrated to timeframe
  let volPct = 0.002;
  switch (timeframe) {
    case '1s': volPct = 0.0003; break;
    case '1m': volPct = 0.0012; break;
    case '5m': volPct = 0.0022; break;
    case '15m': volPct = 0.0035; break;
    case '1h': volPct = 0.0065; break;
    case '4h': volPct = 0.012; break;
    case '1D': volPct = 0.022; break;
  }
  const vol = basePrice * volPct;

  // We construct the series backward from the latest candle (index count - 1)
  // so that candles[count - 1].close is EXACTLY equal to basePrice.
  // This completely eliminates any artificial price discrepancy or sudden drop when the live tick engine starts.
  let currClose = basePrice;

  for (let i = count - 1; i >= 0; i--) {
    const timestamp = now - (count - 1 - i) * stepMs;
    const close = currClose;

    // Harmonic wave oscillation + subtle noise for organic chart movement
    const wave = Math.sin(i * 0.15) * vol * 0.6 + Math.cos(i * 0.05) * vol * 0.4;
    const noise = (Math.random() - 0.49) * vol * 0.8;
    const microTrend = 0.00015 * vol; // natural subtle drift across the historical series

    // Backwards delta: forward close = open + delta => open = close - delta
    const delta = wave + noise + microTrend;
    const rawOpen = Math.max(0.0001, close - delta);
    const open = +rawOpen.toFixed(4);

    const wickSpread = Math.random() * vol * 0.5;
    const high = +(Math.max(open, close) + wickSpread).toFixed(4);
    const low = +(Math.max(0.0001, Math.min(open, close) - wickSpread)).toFixed(4);
    const volume = Math.floor(1000 + Math.random() * 8000 + Math.abs(close - open) * 120);

    candles[i] = {
      timestamp,
      open,
      high,
      low,
      close: +close.toFixed(4),
      volume,
    };

    // The open of candle[i] becomes the close of the preceding candle[i - 1]
    currClose = open;
  }

  // Anchor the latest candle's close strictly to basePrice
  const lastIdx = count - 1;
  candles[lastIdx].close = basePrice;
  candles[lastIdx].high = Math.max(candles[lastIdx].high, basePrice);
  candles[lastIdx].low = Math.min(candles[lastIdx].low, basePrice);

  return candles;
}

export function generateOrderBook(midPrice: number, precision: number): OrderBookData {
  const bids = [];
  const asks = [];
  const levels = 9;
  const tickStep = midPrice * 0.0003;

  let bidTotal = 0;
  for (let i = 1; i <= levels; i++) {
    const price = +(midPrice - i * tickStep).toFixed(precision);
    const size = +(Math.random() * 2.5 + 0.3 * (levels - i)).toFixed(3);
    bidTotal += size;
    bids.push({ price, size, total: +bidTotal.toFixed(3) });
  }

  let askTotal = 0;
  for (let i = 1; i <= levels; i++) {
    const price = +(midPrice + i * tickStep).toFixed(precision);
    const size = +(Math.random() * 2.5 + 0.3 * (levels - i)).toFixed(3);
    askTotal += size;
    asks.push({ price, size, total: +askTotal.toFixed(3) });
  }

  const bestBid = bids[0].price;
  const bestAsk = asks[0].price;
  const spread = +(bestAsk - bestBid).toFixed(precision);
  const spreadPct = +((spread / midPrice) * 100).toFixed(4);

  return {
    bids,
    asks,
    spread,
    spreadPct,
  };
}
