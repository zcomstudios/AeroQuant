import React from 'react';
import { OrderBookData } from '../types/trading';

interface OrderBookDepthProps {
  orderBook: OrderBookData;
  currentPrice: number;
  precision: number;
  onPriceSelect?: (price: number) => void;
}

export const OrderBookDepth: React.FC<OrderBookDepthProps> = ({
  orderBook,
  currentPrice,
  precision,
  onPriceSelect,
}) => {
  const maxAskTotal = orderBook.asks.length > 0 ? orderBook.asks[orderBook.asks.length - 1].total : 1;
  const maxBidTotal = orderBook.bids.length > 0 ? orderBook.bids[orderBook.bids.length - 1].total : 1;
  const maxTotal = Math.max(maxAskTotal, maxBidTotal);

  return (
    <div className="flex flex-col h-full bg-[#0a0e17] border-l border-slate-800 text-xs font-mono select-none">
      <div className="px-3 py-2 border-b border-slate-800 bg-[#0e1320] flex items-center justify-between">
        <span className="font-semibold text-slate-300 text-[11px] uppercase tracking-wider">Order Book & Depth</span>
        <span className="text-[10px] text-slate-400">Spread: <span className="text-slate-200">{orderBook.spread.toFixed(precision)}</span> ({orderBook.spreadPct.toFixed(3)}%)</span>
      </div>

      <div className="px-3 py-1 flex items-center justify-between text-[10px] text-slate-400 border-b border-slate-800/60 font-sans">
        <span>Price (USDT)</span>
        <span>Size</span>
        <span>Total</span>
      </div>

      {/* Asks (Sells - Red) in reverse order */}
      <div className="flex-1 flex flex-col justify-end overflow-hidden py-1">
        {orderBook.asks.slice(0, 8).reverse().map((ask, idx) => {
          const depthPct = Math.min(100, (ask.total / maxTotal) * 100);
          return (
            <div
              key={`ask-${idx}`}
              onClick={() => onPriceSelect && onPriceSelect(ask.price)}
              className="relative flex items-center justify-between px-3 py-0.5 text-[11px] cursor-pointer hover:bg-rose-950/30 group"
            >
              <div
                className="absolute right-0 top-0 bottom-0 bg-rose-500/15 pointer-events-none transition-all duration-150"
                style={{ width: `${depthPct}%` }}
              />
              <span className="text-rose-400 font-semibold relative z-10 group-hover:underline">
                {ask.price.toFixed(precision)}
              </span>
              <span className="text-slate-300 relative z-10">{ask.size.toFixed(3)}</span>
              <span className="text-slate-400 relative z-10">{ask.total.toFixed(3)}</span>
            </div>
          );
        })}
      </div>

      {/* Mid Market Price Badge */}
      <div className="px-3 py-1.5 bg-[#0e1626] border-y border-slate-800 flex items-center justify-between">
        <span className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
          ${currentPrice.toFixed(precision)}
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping inline-block"></span>
        </span>
        <span className="text-[10px] text-slate-400">Real-Time Depth</span>
      </div>

      {/* Bids (Buys - Green) */}
      <div className="flex-1 flex flex-col overflow-hidden py-1">
        {orderBook.bids.slice(0, 8).map((bid, idx) => {
          const depthPct = Math.min(100, (bid.total / maxTotal) * 100);
          return (
            <div
              key={`bid-${idx}`}
              onClick={() => onPriceSelect && onPriceSelect(bid.price)}
              className="relative flex items-center justify-between px-3 py-0.5 text-[11px] cursor-pointer hover:bg-emerald-950/30 group"
            >
              <div
                className="absolute right-0 top-0 bottom-0 bg-emerald-500/15 pointer-events-none transition-all duration-150"
                style={{ width: `${depthPct}%` }}
              />
              <span className="text-emerald-400 font-semibold relative z-10 group-hover:underline">
                {bid.price.toFixed(precision)}
              </span>
              <span className="text-slate-300 relative z-10">{bid.size.toFixed(3)}</span>
              <span className="text-slate-400 relative z-10">{bid.total.toFixed(3)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
