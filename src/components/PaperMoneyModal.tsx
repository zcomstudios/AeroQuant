import React, { useState } from 'react';
import { PaperTradingConfig } from '../types/trading';
import {
  Wallet,
  Coins,
  RefreshCcw,
  Sliders,
  ShieldCheck,
  CheckCircle,
  HelpCircle,
  Globe,
  PlusCircle,
  ArrowDownCircle,
  Zap,
} from 'lucide-react';

interface PaperMoneyModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: PaperTradingConfig;
  onUpdateConfig: (newConfig: Partial<PaperTradingConfig>) => void;
  availableCash: number;
  totalEquity: number;
  realizedPnL: number;
  unrealizedPnL: number;
  totalTradesCount: number;
  onAddFunds: (amount: number) => void;
  onResetPaperAccount: (newBalance: number) => void;
}

export const PaperMoneyModal: React.FC<PaperMoneyModalProps> = ({
  isOpen,
  onClose,
  config,
  onUpdateConfig,
  availableCash,
  totalEquity,
  realizedPnL,
  unrealizedPnL,
  totalTradesCount,
  onAddFunds,
  onResetPaperAccount,
}) => {
  const [customDeposit, setCustomDeposit] = useState<string>('10000');
  const [customResetAmount, setCustomResetAmount] = useState<string>('10000');
  const [activeTab, setActiveTab] = useState<'wallet' | 'simulation_settings' | 'testnet_guide'>('wallet');

  if (!isOpen) return null;

  const initialCap = config.initialCapital || 10000;
  const overallRoiPct = ((totalEquity - initialCap) / initialCap) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 select-none">
      <div className="bg-[#0c121e] border border-blue-900/50 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-[#0f172a] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600/20 text-blue-400 rounded-xl border border-blue-500/30">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">Paper Money & Sandbox Engine</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  100% RISK-FREE
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Test automated algorithmic strategies & predictive models with zero capital exposure.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex border-b border-slate-800 bg-[#090d16] px-5 text-xs font-medium">
          <button
            onClick={() => setActiveTab('wallet')}
            className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'wallet'
                ? 'border-blue-500 text-blue-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Paper Balance & Faucet</span>
          </button>
          <button
            onClick={() => setActiveTab('simulation_settings')}
            className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'simulation_settings'
                ? 'border-blue-500 text-blue-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Slippage & Latency Settings</span>
          </button>
          <button
            onClick={() => setActiveTab('testnet_guide')}
            className={`py-2.5 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'testnet_guide'
                ? 'border-blue-500 text-blue-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Exchange Testnets Guide</span>
          </button>
        </div>

        {/* Tab 1: Paper Balance & Faucet */}
        {activeTab === 'wallet' && (
          <div className="p-5 overflow-y-auto space-y-5 text-xs font-mono">
            {/* Balance Overview Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-[#11192b] border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase block font-sans">Available Cash</span>
                <span className="text-white font-bold text-sm block mt-1">${availableCash.toFixed(2)}</span>
                <span className="text-[10px] text-slate-500 font-sans">Unallocated USDT</span>
              </div>

              <div className="p-3 rounded-xl bg-[#11192b] border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase block font-sans">Total Paper Equity</span>
                <span className="text-blue-400 font-bold text-sm block mt-1">${totalEquity.toFixed(2)}</span>
                <span className="text-[10px] text-slate-500 font-sans">Cash + Margin + PnL</span>
              </div>

              <div className="p-3 rounded-xl bg-[#11192b] border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase block font-sans">Unrealized PnL</span>
                <span className={`font-bold text-sm block mt-1 ${unrealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {unrealizedPnL >= 0 ? '+' : ''}${unrealizedPnL.toFixed(2)}
                </span>
                <span className="text-[10px] text-slate-500 font-sans">Open Positions</span>
              </div>

              <div className="p-3 rounded-xl bg-[#11192b] border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase block font-sans">Paper ROI</span>
                <span className={`font-bold text-sm block mt-1 ${overallRoiPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {overallRoiPct >= 0 ? '+' : ''}{overallRoiPct.toFixed(2)}%
                </span>
                <span className="text-[10px] text-slate-500 font-sans">{totalTradesCount} trades executed</span>
              </div>
            </div>

            {/* Instant Paper Faucet */}
            <div className="p-4 rounded-xl bg-[#0f1728] border border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between font-sans">
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
                    Instant Paper USDT Faucet
                  </h4>
                  <p className="text-[11px] text-slate-400">Inject additional simulated funds into your paper balance.</p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[1000, 5000, 10000, 50000].map(amount => (
                  <button
                    key={amount}
                    onClick={() => onAddFunds(amount)}
                    className="py-2 px-2 rounded-lg bg-[#182338] hover:bg-emerald-950/40 hover:border-emerald-500/60 border border-slate-700/60 text-slate-200 hover:text-emerald-300 font-bold text-xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>+${amount.toLocaleString()}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <div className="relative flex-1">
                  <input
                    type="number"
                    min="100"
                    step="500"
                    value={customDeposit}
                    onChange={e => setCustomDeposit(e.target.value)}
                    placeholder="Custom deposit amount"
                    className="w-full bg-[#182338] border border-slate-700 rounded-lg px-3 py-1.5 text-white text-xs focus:outline-none focus:border-blue-500"
                  />
                  <span className="absolute right-3 top-1.5 text-slate-400 text-xs">USDT</span>
                </div>
                <button
                  onClick={() => {
                    const amt = Number(customDeposit);
                    if (amt > 0) onAddFunds(amt);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-bold text-xs transition-colors shrink-0"
                >
                  Deposit Paper Funds
                </button>
              </div>
            </div>

            {/* Reset Paper Portfolio */}
            <div className="p-4 rounded-xl bg-[#16131c] border border-amber-900/30 space-y-3 font-sans">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <RefreshCcw className="w-3.5 h-3.5 text-amber-400" />
                    Reset Paper Account to Starting Baseline
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Wipes all active positions and orders, resets balance to specified starting capital.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 font-mono">
                <select
                  value={customResetAmount}
                  onChange={e => setCustomResetAmount(e.target.value)}
                  className="bg-[#241a2f] border border-amber-800/60 rounded-lg px-3 py-1.5 text-white text-xs focus:outline-none"
                >
                  <option value="5000">Reset to $5,000 USDT</option>
                  <option value="10000">Reset to $10,000 USDT (Default)</option>
                  <option value="25000">Reset to $25,000 USDT</option>
                  <option value="100000">Reset to $100,000 USDT (Pro Fund)</option>
                </select>

                <button
                  onClick={() => onResetPaperAccount(Number(customResetAmount))}
                  className="px-4 py-1.5 rounded-lg bg-amber-600/20 border border-amber-600/50 hover:bg-amber-600 hover:text-white text-amber-300 font-sans font-bold text-xs transition-colors"
                >
                  Reset Paper Sandbox
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Simulation Settings */}
        {activeTab === 'simulation_settings' && (
          <div className="p-5 overflow-y-auto space-y-4 text-xs font-sans">
            <p className="text-slate-400 text-xs">
              Configure real-world friction so that your automated algorithmic bots and predictive trend strategies are backtested against realistic trading conditions.
            </p>

            {/* Slippage Slider */}
            <div className="p-3.5 rounded-xl bg-[#101726] border border-slate-800 space-y-2">
              <div className="flex justify-between items-center font-mono">
                <span className="font-sans font-bold text-slate-200">Simulated Slippage</span>
                <span className="text-blue-400 font-bold">{config.simulatedSlippagePct}%</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Difference between expected order price and actual execution fill price in volatile market conditions.
              </p>
              <input
                type="range"
                min="0.0"
                max="0.5"
                step="0.01"
                value={config.simulatedSlippagePct}
                onChange={e => onUpdateConfig({ simulatedSlippagePct: Number(e.target.value) })}
                className="w-full accent-blue-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>0.00% (Instant Exact)</span>
                <span>0.04% (Typical Liquid)</span>
                <span>0.50% (High Volatility)</span>
              </div>
            </div>

            {/* Commission Fees */}
            <div className="p-3.5 rounded-xl bg-[#101726] border border-slate-800 space-y-2">
              <div className="flex justify-between items-center font-mono">
                <span className="font-sans font-bold text-slate-200">Exchange Commission / Taker Fee</span>
                <span className="text-amber-400 font-bold">{config.simulatedFeeRatePct}%</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Simulated exchange fee deducted on order entry and exit (Binance / Bybit standard tier is ~0.04% taker).
              </p>
              <input
                type="range"
                min="0.0"
                max="0.1"
                step="0.005"
                value={config.simulatedFeeRatePct}
                onChange={e => onUpdateConfig({ simulatedFeeRatePct: Number(e.target.value) })}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>0.00% (Zero Fee)</span>
                <span>0.04% (Standard VIP0)</span>
                <span>0.10% (Retail Tier)</span>
              </div>
            </div>

            {/* Execution Latency */}
            <div className="p-3.5 rounded-xl bg-[#101726] border border-slate-800 space-y-2">
              <div className="flex justify-between items-center font-mono">
                <span className="font-sans font-bold text-slate-200">Execution Latency</span>
                <span className="text-emerald-400 font-bold">{config.simulatedLatencyMs} ms</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Simulated network round-trip time between algorithmic signal emission and order book matching.
              </p>
              <input
                type="range"
                min="10"
                max="500"
                step="10"
                value={config.simulatedLatencyMs}
                onChange={e => onUpdateConfig({ simulatedLatencyMs: Number(e.target.value) })}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>10 ms (Co-located HFT)</span>
                <span>60 ms (Cloud VPS)</span>
                <span>500 ms (High Ping)</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Exchange Testnets Guide */}
        {activeTab === 'testnet_guide' && (
          <div className="p-5 overflow-y-auto space-y-4 text-xs font-sans">
            <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-800/40 space-y-2">
              <h4 className="font-bold text-blue-300 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-blue-400" />
                How to Connect to Real Exchange Testnets (Paper Trading)
              </h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Crypto exchanges provide sandbox environments where you can test algorithmic bots with unlimited free test tokens using real exchange API endpoints:
              </p>
            </div>

            <div className="space-y-3 font-mono text-[11px]">
              <div className="p-3 rounded-lg bg-[#101726] border border-slate-800 space-y-1">
                <div className="flex justify-between text-white font-bold">
                  <span>1. Binance Futures Testnet</span>
                  <span className="text-emerald-400">testnet.binancefuture.com</span>
                </div>
                <p className="text-slate-400 font-sans text-xs">
                  Login with GitHub to receive 15,000 free test USDT and an API key with zero risk.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[#101726] border border-slate-800 space-y-1">
                <div className="flex justify-between text-white font-bold">
                  <span>2. Bybit Testnet Demo</span>
                  <span className="text-emerald-400">testnet.bybit.com</span>
                </div>
                <p className="text-slate-400 font-sans text-xs">
                  Full copy of Bybit order books and WebSocket feeds with testnet faucet deposits.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[#101726] border border-slate-800 space-y-1">
                <div className="flex justify-between text-white font-bold">
                  <span>3. Built-In AeroQuant Engine</span>
                  <span className="text-blue-400">Zero Setup Required</span>
                </div>
                <p className="text-slate-400 font-sans text-xs">
                  Our internal engine provides instant high-frequency paper execution, order book depth, automated strategy loops, and live PnL tracking directly in your browser.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-[#0a0e17] border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-mono">
            State saved automatically to browser cache
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs font-sans transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
