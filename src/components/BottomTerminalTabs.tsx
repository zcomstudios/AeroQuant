import React, { useState } from 'react';
import {
  BotSignalEvent,
  Order,
  Position,
  PredictionCone,
  TradeHistoryItem,
} from '../types/trading';
import {
  Briefcase,
  ListOrdered,
  Radio,
  History,
  TrendingUp,
  Cpu,
  XCircle,
  ExternalLink,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

interface BottomTerminalTabsProps {
  positions: Position[];
  orders: Order[];
  tradeHistory: TradeHistoryItem[];
  signalLog: BotSignalEvent[];
  predictionCone: PredictionCone;
  precision: number;
  onClosePosition: (positionId: string) => void;
  onCancelOrder: (orderId: string) => void;
}

export const BottomTerminalTabs: React.FC<BottomTerminalTabsProps> = ({
  positions,
  orders,
  tradeHistory,
  signalLog,
  predictionCone,
  precision,
  onClosePosition,
  onCancelOrder,
}) => {
  const [activeTab, setActiveTab] = useState<
    'positions' | 'orders' | 'signals' | 'history' | 'diagnostics'
  >('positions');

  const totalPnL = tradeHistory.reduce((acc, t) => acc + t.pnl, 0);
  const winCount = tradeHistory.filter(t => t.pnl > 0).length;
  const winRate = tradeHistory.length > 0 ? (winCount / tradeHistory.length) * 100 : 0;

  return (
    <div className="flex flex-col h-full bg-[#0a0e17] border-t border-slate-800 text-xs font-mono select-none">
      {/* Navigation Tab Header */}
      <div className="flex items-center justify-between px-3 bg-[#0d1322] border-b border-slate-800">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('positions')}
            className={`px-3 py-2 font-medium transition-colors border-b-2 flex items-center gap-1.5 ${
              activeTab === 'positions'
                ? 'border-blue-500 text-blue-400 font-bold bg-[#121929]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Positions ({positions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`px-3 py-2 font-medium transition-colors border-b-2 flex items-center gap-1.5 ${
              activeTab === 'orders'
                ? 'border-blue-500 text-blue-400 font-bold bg-[#121929]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span>Open Orders ({orders.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('signals')}
            className={`px-3 py-2 font-medium transition-colors border-b-2 flex items-center gap-1.5 ${
              activeTab === 'signals'
                ? 'border-blue-500 text-blue-400 font-bold bg-[#121929]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span>Bot Signals ({signalLog.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`px-3 py-2 font-medium transition-colors border-b-2 flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'border-blue-500 text-blue-400 font-bold bg-[#121929]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Trade History ({tradeHistory.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('diagnostics')}
            className={`px-3 py-2 font-medium transition-colors border-b-2 flex items-center gap-1.5 ${
              activeTab === 'diagnostics'
                ? 'border-blue-500 text-blue-400 font-bold bg-[#121929]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>Cone Uncertainty Diagnostics</span>
          </button>
        </div>

        {/* Global Summary Badge */}
        <div className="flex items-center gap-3 text-[11px] text-slate-400 py-1">
          <span>
            Win Rate: <span className="text-emerald-400 font-bold">{winRate.toFixed(1)}%</span>
          </span>
          <span>
            Realized PnL:{' '}
            <span className={totalPnL >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
              {totalPnL >= 0 ? '+' : ''}${totalPnL.toFixed(2)}
            </span>
          </span>
        </div>
      </div>

      {/* Tab Content Body */}
      <div className="flex-1 overflow-y-auto p-2">
        {/* TAB 1: POSITIONS */}
        {activeTab === 'positions' && (
          positions.length === 0 ? (
            <div className="h-28 flex flex-col items-center justify-center text-slate-500 text-xs">
              <Briefcase className="w-6 h-6 mb-1 opacity-40" />
              <span>No active positions. Execute a trade or turn on auto-strategy bots.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-1 px-2 font-medium">Symbol</th>
                    <th className="py-1 px-2 font-medium">Side</th>
                    <th className="py-1 px-2 font-medium">Size</th>
                    <th className="py-1 px-2 font-medium">Entry Price</th>
                    <th className="py-1 px-2 font-medium">Mark Price</th>
                    <th className="py-1 px-2 font-medium">Liq. Price</th>
                    <th className="py-1 px-2 font-medium">Margin</th>
                    <th className="py-1 px-2 font-medium">Unrealized PnL</th>
                    <th className="py-1 px-2 font-medium">TP / SL</th>
                    <th className="py-1 px-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {positions.map(pos => {
                    const isLong = pos.side === 'LONG';
                    const isProfit = pos.unrealizedPnL >= 0;

                    return (
                      <tr key={pos.id} className="hover:bg-slate-900/50">
                        <td className="py-1.5 px-2 font-bold text-white flex items-center gap-1.5">
                          {pos.symbol}
                          <span className="text-[10px] text-amber-400 font-normal">{pos.leverage}x</span>
                        </td>
                        <td className="py-1.5 px-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isLong ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                          }`}>
                            {pos.side}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-slate-200">{pos.size.toFixed(4)}</td>
                        <td className="py-1.5 px-2 text-slate-300">${pos.entryPrice.toFixed(precision)}</td>
                        <td className="py-1.5 px-2 text-slate-200 font-semibold">${pos.currentPrice.toFixed(precision)}</td>
                        <td className="py-1.5 px-2 text-amber-400">${pos.liquidationPrice.toFixed(precision)}</td>
                        <td className="py-1.5 px-2 text-slate-400">${pos.margin.toFixed(2)}</td>
                        <td className={`py-1.5 px-2 font-bold ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isProfit ? '+' : ''}${pos.unrealizedPnL.toFixed(2)} ({isProfit ? '+' : ''}{pos.unrealizedPnLPct.toFixed(2)}%)
                        </td>
                        <td className="py-1.5 px-2 text-[10px] text-slate-400">
                          {pos.takeProfit ? <span className="text-emerald-400">TP: ${pos.takeProfit.toFixed(precision)} </span> : null}
                          {pos.stopLoss ? <span className="text-rose-400">SL: ${pos.stopLoss.toFixed(precision)}</span> : null}
                          {!pos.takeProfit && !pos.stopLoss && 'None'}
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <button
                            onClick={() => onClosePosition(pos.id)}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-rose-900/40 text-rose-300 border border-slate-700 text-[10px] transition-colors"
                          >
                            Market Close
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* TAB 2: ACTIVE ORDERS */}
        {activeTab === 'orders' && (
          orders.length === 0 ? (
            <div className="h-28 flex flex-col items-center justify-center text-slate-500 text-xs">
              <ListOrdered className="w-6 h-6 mb-1 opacity-40" />
              <span>No open pending limit/stop orders.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-1 px-2 font-medium">Time</th>
                    <th className="py-1 px-2 font-medium">Symbol</th>
                    <th className="py-1 px-2 font-medium">Type</th>
                    <th className="py-1 px-2 font-medium">Side</th>
                    <th className="py-1 px-2 font-medium">Price</th>
                    <th className="py-1 px-2 font-medium">Amount</th>
                    <th className="py-1 px-2 font-medium">Notional</th>
                    <th className="py-1 px-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orders.map(ord => (
                    <tr key={ord.id} className="hover:bg-slate-900/50">
                      <td className="py-1.5 px-2 text-slate-400">{new Date(ord.timestamp).toLocaleTimeString()}</td>
                      <td className="py-1.5 px-2 text-white font-bold">{ord.symbol}</td>
                      <td className="py-1.5 px-2 text-slate-300">{ord.type}</td>
                      <td className={`py-1.5 px-2 font-bold ${ord.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {ord.side}
                      </td>
                      <td className="py-1.5 px-2 text-slate-200">${ord.price.toFixed(precision)}</td>
                      <td className="py-1.5 px-2 text-slate-300">{ord.amount.toFixed(4)}</td>
                      <td className="py-1.5 px-2 text-slate-400">${ord.notional.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-right">
                        <button
                          onClick={() => onCancelOrder(ord.id)}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]"
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* TAB 3: BOT SIGNAL STREAM */}
        {activeTab === 'signals' && (
          signalLog.length === 0 ? (
            <div className="h-28 flex flex-col items-center justify-center text-slate-500 text-xs">
              <Radio className="w-6 h-6 mb-1 opacity-40 text-blue-400" />
              <span>Algorithmic bots actively monitoring tick telemetry. Waiting for next signal cross...</span>
            </div>
          ) : (
            <div className="space-y-1">
              {signalLog.slice(0, 30).map(sig => (
                <div
                  key={sig.id}
                  className="p-1.5 rounded bg-[#0e1424] border border-slate-800/80 flex items-center justify-between text-[11px]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-[10px] text-slate-500">
                      {new Date(sig.timestamp).toLocaleTimeString()}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      sig.action === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                    }`}>
                      {sig.action}
                    </span>
                    <span className="text-white font-semibold">{sig.strategyName}</span>
                    <span className="text-slate-400">· {sig.reason}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-slate-300 font-mono">${sig.price.toFixed(precision)}</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      sig.executed ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/60' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {sig.executed ? '✓ AUTO-EXECUTED' : 'SIGNAL ONLY'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* TAB 4: TRADE HISTORY */}
        {activeTab === 'history' && (
          tradeHistory.length === 0 ? (
            <div className="h-28 flex flex-col items-center justify-center text-slate-500 text-xs">
              <History className="w-6 h-6 mb-1 opacity-40" />
              <span>No trade history recorded yet.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-1 px-2 font-medium">Time</th>
                    <th className="py-1 px-2 font-medium">Symbol</th>
                    <th className="py-1 px-2 font-medium">Side</th>
                    <th className="py-1 px-2 font-medium">Entry</th>
                    <th className="py-1 px-2 font-medium">Exit</th>
                    <th className="py-1 px-2 font-medium">Size</th>
                    <th className="py-1 px-2 font-medium">PnL ($)</th>
                    <th className="py-1 px-2 font-medium">PnL (%)</th>
                    <th className="py-1 px-2 font-medium">Strategy Trigger</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {tradeHistory.map(hist => {
                    const isWin = hist.pnl >= 0;
                    return (
                      <tr key={hist.id} className="hover:bg-slate-900/50">
                        <td className="py-1.5 px-2 text-slate-400">{new Date(hist.timestamp).toLocaleTimeString()}</td>
                        <td className="py-1.5 px-2 text-white font-bold">{hist.symbol}</td>
                        <td className={`py-1.5 px-2 font-bold ${hist.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {hist.side}
                        </td>
                        <td className="py-1.5 px-2 text-slate-300">${hist.entryPrice.toFixed(precision)}</td>
                        <td className="py-1.5 px-2 text-slate-200">${hist.exitPrice.toFixed(precision)}</td>
                        <td className="py-1.5 px-2 text-slate-300">{hist.size.toFixed(4)}</td>
                        <td className={`py-1.5 px-2 font-bold ${isWin ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isWin ? '+' : ''}${hist.pnl.toFixed(2)}
                        </td>
                        <td className={`py-1.5 px-2 font-bold ${isWin ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isWin ? '+' : ''}{hist.pnlPct.toFixed(2)}%
                        </td>
                        <td className="py-1.5 px-2 text-slate-400 text-[10px]">{hist.reason}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* TAB 5: CONE OF UNCERTAINTY DIAGNOSTICS */}
        {activeTab === 'diagnostics' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs p-1">
            {/* The Stitching Anchor Diagnostics */}
            <div className="p-3 bg-[#0d1424] border border-blue-900/40 rounded-lg space-y-2">
              <div className="flex items-center gap-1.5 text-blue-400 font-bold text-xs">
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping"></span>
                <span>The Stitching Anchor</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Connects historical reality and forward extrapolation seamlessly without gap or spatial floating.
              </p>
              <div className="bg-[#080d18] p-2 rounded border border-slate-800 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Anchor Timestamp:</span>
                  <span className="text-white">{new Date(predictionCone.stitchingAnchor.timestamp).toLocaleTimeString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Anchor Close Price:</span>
                  <span className="text-blue-300 font-bold">${predictionCone.stitchingAnchor.close.toFixed(precision)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Initial Step (t=0) Error:</span>
                  <span className="text-emerald-400 font-bold">0.000 USDT (Zero Divergence)</span>
                </div>
              </div>
            </div>

            {/* The Cone of Uncertainty Diagnostics */}
            <div className="p-3 bg-[#0d1424] border border-blue-900/40 rounded-lg space-y-2">
              <div className="flex items-center gap-1.5 text-blue-400 font-bold text-xs">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>The Cone of Uncertainty</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Confidence degrades over time. Visual error margins expand with $\sigma \cdot \sqrt&#123;t&#125;$ rightward.
              </p>
              <div className="bg-[#080d18] p-2 rounded border border-slate-800 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Model Degradation:</span>
                  <span className="text-amber-400 font-bold">{predictionCone.confidenceScore}% Model Confidence</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Step Volatility (&#963;):</span>
                  <span className="text-slate-200">{(predictionCone.volatilityEstimate).toFixed(3)}% / bar</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Horizon Span:</span>
                  <span className="text-slate-200">+{predictionCone.horizonCandles} future bars</span>
                </div>
              </div>
            </div>

            {/* Visual Distinction & Timeline Diagnostics */}
            <div className="p-3 bg-[#0d1424] border border-blue-900/40 rounded-lg space-y-2">
              <div className="flex items-center gap-1.5 text-blue-400 font-bold text-xs">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Visual Distinction & Forced Padding</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Psychological boundary enforced via solid candles vs. dashed speculative lines + forced future x-axis bounds.
              </p>
              <div className="bg-[#080d18] p-2 rounded border border-slate-800 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Verified Reality:</span>
                  <span className="text-emerald-400 font-bold">Solid Candlesticks</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Mean Forecast:</span>
                  <span className="text-blue-400 font-bold">Dashed #2979ff Neon Blue</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Bull / Bear Channels:</span>
                  <span className="text-emerald-400">#00e676 / #ff1744 Dashed</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
