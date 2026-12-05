import React, { useState } from 'react';
import { CryptoPair } from '../types/trading';

interface OrderEntryPanelProps {
  pair: CryptoPair;
  availableBalance: number;
  onOpenFaucet?: () => void;
  onExecuteOrder: (params: {
    side: 'BUY' | 'SELL';
    type: 'MARKET' | 'LIMIT';
    price: number;
    amount: number;
    leverage: number;
    stopLossPct?: number;
    takeProfitPct?: number;
  }) => void;
}

export const OrderEntryPanel: React.FC<OrderEntryPanelProps> = ({
  pair,
  availableBalance,
  onOpenFaucet,
  onExecuteOrder,
}) => {
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [limitPrice, setLimitPrice] = useState<number>(pair.price);
  const [amountUsdt, setAmountUsdt] = useState<number>(Math.min(1000, availableBalance * 0.25));
  const [leverage, setLeverage] = useState<number>(3);
  const [tpEnabled, setTpEnabled] = useState<boolean>(true);
  const [tpPct, setTpPct] = useState<number>(3.0);
  const [slEnabled, setSlEnabled] = useState<boolean>(true);
  const [slPct, setSlPct] = useState<number>(1.5);

  const execPrice = orderType === 'MARKET' ? pair.price : limitPrice;
  const notional = amountUsdt * leverage;
  const coinAmount = execPrice > 0 ? notional / execPrice : 0;

  // Calculate liquidation price
  const maintenanceMargin = 0.01; // 1%
  const liqDeltaPct = (1 / leverage) - maintenanceMargin;
  const estimatedLiqPrice =
    orderSide === 'BUY'
      ? Math.max(0, execPrice * (1 - liqDeltaPct))
      : execPrice * (1 + liqDeltaPct);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (amountUsdt <= 0 || amountUsdt > availableBalance) return;

    onExecuteOrder({
      side: orderSide,
      type: orderType,
      price: execPrice,
      amount: coinAmount,
      leverage,
      stopLossPct: slEnabled ? slPct : undefined,
      takeProfitPct: tpEnabled ? tpPct : undefined,
    });
  };

  const setPercentAmount = (pct: number) => {
    setAmountUsdt(Math.floor(availableBalance * (pct / 100)));
  };

  return (
    <div className="flex flex-col h-full bg-[#0d121f] text-xs font-sans border-l border-slate-800 p-3 select-none">
      {/* Side Selector Tabs (Long / Short) */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#090d16] rounded-lg mb-3">
        <button
          type="button"
          onClick={() => setOrderSide('BUY')}
          className={`py-1.5 font-bold rounded-md transition-all text-xs flex items-center justify-center gap-1 ${
            orderSide === 'BUY'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>OPEN LONG</span>
        </button>
        <button
          type="button"
          onClick={() => setOrderSide('SELL')}
          className={`py-1.5 font-bold rounded-md transition-all text-xs flex items-center justify-center gap-1 ${
            orderSide === 'SELL'
              ? 'bg-rose-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>OPEN SHORT</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex-1 flex flex-col justify-between">
        <div className="space-y-3">
          {/* Order Type Selector */}
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400">Order Type</span>
            <div className="flex items-center gap-1 bg-[#151c2d] p-0.5 rounded">
              <button
                type="button"
                onClick={() => setOrderType('MARKET')}
                className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                  orderType === 'MARKET' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                Market
              </button>
              <button
                type="button"
                onClick={() => setOrderType('LIMIT')}
                className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                  orderType === 'LIMIT' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                Limit
              </button>
            </div>
          </div>

          {/* Leverage Selector */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-slate-400">Leverage Cross</span>
              <span className="text-[11px] font-mono font-bold text-amber-400">{leverage}x</span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[1, 2, 3, 5, 10].map(lev => (
                <button
                  type="button"
                  key={lev}
                  onClick={() => setLeverage(lev)}
                  className={`py-1 text-[10px] font-mono rounded border transition-colors ${
                    leverage === lev
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-bold'
                      : 'bg-[#151c2d] border-slate-700/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lev}x
                </button>
              ))}
            </div>
          </div>

          {/* Limit Price Input (if Limit order) */}
          {orderType === 'LIMIT' && (
            <div>
              <span className="text-[11px] text-slate-400 block mb-1">Limit Price (USDT)</span>
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  value={limitPrice}
                  onChange={e => setLimitPrice(Number(e.target.value))}
                  className="w-full bg-[#151c2d] border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          )}

          {/* Amount / Margin Input */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-slate-400">Margin Collateral</span>
              <div className="flex items-center gap-1.5 text-[11px] font-mono">
                <span className="text-slate-400">Avail: ${availableBalance.toFixed(2)}</span>
                {onOpenFaucet && (
                  <button
                    type="button"
                    onClick={onOpenFaucet}
                    className="text-[10px] text-blue-400 hover:text-blue-300 font-sans underline"
                  >
                    +Faucet
                  </button>
                )}
              </div>
            </div>
            <div className="relative">
              <input
                type="number"
                min="10"
                max={availableBalance}
                value={amountUsdt}
                onChange={e => setAmountUsdt(Number(e.target.value))}
                className="w-full bg-[#151c2d] border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 font-mono text-xs focus:outline-none focus:border-blue-500"
              />
              <span className="absolute right-2.5 top-1.5 text-slate-400 text-xs font-mono">USDT</span>
            </div>

            {/* Quick Percent Buttons */}
            <div className="grid grid-cols-4 gap-1 mt-1.5">
              {[25, 50, 75, 100].map(pct => (
                <button
                  type="button"
                  key={pct}
                  onClick={() => setPercentAmount(pct)}
                  className="py-0.5 text-[10px] font-mono rounded bg-[#151c2d] text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          {/* TP & SL Quick Config */}
          <div className="bg-[#121929] border border-slate-800 p-2 rounded-lg space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={tpEnabled}
                  onChange={e => setTpEnabled(e.target.checked)}
                  className="accent-emerald-500 rounded"
                />
                <span>Take Profit (+{tpPct}%)</span>
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                max="50"
                value={tpPct}
                onChange={e => setTpPct(Number(e.target.value))}
                className="w-12 bg-[#0a0e17] border border-slate-700 rounded text-right px-1 py-0.5 text-[11px] font-mono text-emerald-400"
              />
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={slEnabled}
                  onChange={e => setSlEnabled(e.target.checked)}
                  className="accent-rose-500 rounded"
                />
                <span>Stop Loss (-{slPct}%)</span>
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                max="25"
                value={slPct}
                onChange={e => setSlPct(Number(e.target.value))}
                className="w-12 bg-[#0a0e17] border border-slate-700 rounded text-right px-1 py-0.5 text-[11px] font-mono text-rose-400"
              />
            </div>
          </div>

          {/* Order Summary & Metrics */}
          <div className="space-y-1 py-1 text-[11px] border-t border-slate-800/80 font-mono">
            <div className="flex justify-between text-slate-400">
              <span>Position Value (Notional)</span>
              <span className="text-slate-200">${notional.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Position Size</span>
              <span className="text-slate-200">{coinAmount.toFixed(4)} {pair.base}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Est. Liq Price</span>
              <span className="text-amber-400">${estimatedLiqPrice.toFixed(pair.precision)}</span>
            </div>
          </div>
        </div>

        {/* Submit Execution Button */}
        <div>
          <button
            type="submit"
            disabled={amountUsdt <= 0 || amountUsdt > availableBalance}
            className={`w-full py-2.5 rounded-lg font-bold text-sm tracking-wide transition-all shadow-lg mt-3 ${
              orderSide === 'BUY'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/40'
                : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-950/40'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {orderSide === 'BUY' ? `PAPER LONG ${pair.base}` : `PAPER SHORT ${pair.base}`}
          </button>
          <div className="flex items-center justify-center gap-1 text-[10px] text-slate-500 font-mono mt-1">
            <span>Simulated Paper Fill (0 Risk)</span>
          </div>
        </div>
      </form>
    </div>
  );
};
