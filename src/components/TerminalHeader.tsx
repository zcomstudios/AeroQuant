import React from 'react';
import { CryptoPair, LiveFeedStatus, MarketDataMode } from '../types/trading';
import {
  TrendingUp,
  TrendingDown,
  Bot,
  RefreshCw,
  Wallet,
  Radio,
} from 'lucide-react';

interface TerminalHeaderProps {
  currentPair: CryptoPair;
  allPairs: CryptoPair[];
  onSelectPair: (pair: CryptoPair) => void;
  availableBalance: number;
  totalEquity: number;
  unrealizedPnL: number;
  autoTradeEnabled: boolean;
  onToggleAutoTrade: () => void;
  onTriggerShock: (type: 'bull_surge' | 'flash_dip' | 'volatility_spike') => void;
  activeView: 'terminal' | 'bot_lab';
  onSwitchView: (view: 'terminal' | 'bot_lab') => void;
  onResetBalance: () => void;
  onOpenPaperModal: () => void;
  marketMode: MarketDataMode;
  onChangeMarketMode: (mode: MarketDataMode) => void;
  liveFeedSource: string | null;
  liveFeedStatus: LiveFeedStatus;
}

export const TerminalHeader: React.FC<TerminalHeaderProps> = ({
  currentPair,
  allPairs,
  onSelectPair,
  availableBalance,
  totalEquity,
  unrealizedPnL,
  autoTradeEnabled,
  onToggleAutoTrade,
  onTriggerShock,
  activeView,
  onSwitchView,
  onOpenPaperModal,
  marketMode,
  onChangeMarketMode,
  liveFeedSource,
  liveFeedStatus,
}) => {
  const isPositive = currentPair.change24h >= 0;

  return (
    <header className="bg-[#070b13] border-b border-slate-800 text-xs font-mono select-none px-2.5 py-1 flex flex-wrap items-center justify-between gap-2">
      {/* Brand & Market Switcher */}
      <div className="flex items-center gap-2">
        {/* Terminal Logo */}
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center font-bold text-white text-[11px] shadow-xs">
            A
          </div>
          <div>
            <span className="font-bold text-xs tracking-tight text-white font-mono flex items-center gap-1">
              AEROQUANT <span className="text-[9px] text-blue-400 font-mono">v2</span>
            </span>
          </div>
        </div>

        {/* Pair Dropdown Selector */}
        <div className="relative">
          <select
            value={currentPair.id}
            onChange={e => {
              const pair = allPairs.find(p => p.id === e.target.value);
              if (pair) onSelectPair(pair);
            }}
            className="bg-[#101726] border border-slate-700/80 rounded px-2.5 py-1 text-slate-100 font-bold text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            {allPairs.map(p => (
              <option key={p.id} value={p.id}>
                {p.symbol} ({p.name})
              </option>
            ))}
          </select>
        </div>

        {/* 24h Ticker Stats */}
        <div className="hidden lg:flex items-center gap-4 text-[11px] border-l border-slate-800/80 pl-3">
          <div>
            <span className="text-slate-500 block text-[9px] uppercase">Mark Price</span>
            <span className="text-white font-bold text-sm">
              ${currentPair.price.toFixed(currentPair.precision)}
            </span>
          </div>

          <div>
            <span className="text-slate-500 block text-[9px] uppercase">24h Change</span>
            <span className={`font-bold flex items-center gap-0.5 ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {isPositive ? '+' : ''}{currentPair.change24h.toFixed(2)}%
            </span>
          </div>

          <div>
            <span className="text-slate-500 block text-[9px] uppercase">24h High</span>
            <span className="text-slate-300 font-medium">
              ${currentPair.high24h.toFixed(currentPair.precision)}
            </span>
          </div>

          <div>
            <span className="text-slate-500 block text-[9px] uppercase">24h Low</span>
            <span className="text-slate-300 font-medium">
              ${currentPair.low24h.toFixed(currentPair.precision)}
            </span>
          </div>

          <div>
            <span className="text-slate-500 block text-[9px] uppercase">24h Volume</span>
            <span className="text-slate-300 font-medium">
              ${(currentPair.volume24h / 1_000_000).toFixed(1)}M
            </span>
          </div>
        </div>
      </div>

      {/* Center View Selector */}
      <div className="flex items-center bg-[#101726] p-0.5 rounded-lg border border-slate-800 text-xs">
        <button
          onClick={() => onSwitchView('terminal')}
          className={`px-3 py-1 rounded-md font-sans font-semibold transition-all ${
            activeView === 'terminal'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Terminal Chart View
        </button>
        <button
          onClick={() => onSwitchView('bot_lab')}
          className={`px-3 py-1 rounded-md font-sans font-semibold flex items-center gap-1.5 transition-all ${
            activeView === 'bot_lab'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Algorithmic Bots & Strategies</span>
        </button>
      </div>

      {/* Right Controls: Market Shock Generator + Account Equity */}
      <div className="flex items-center gap-3">
        {/* Data Feed Mode Switcher: Sim vs Live Exchange Feed */}
        <div className="flex items-center bg-[#101726] p-0.5 rounded border border-slate-800 text-[10px] font-mono">
          <button
            onClick={() => onChangeMarketMode('simulated')}
            className={`px-2 py-0.5 rounded transition-colors ${
              marketMode === 'simulated'
                ? 'bg-slate-700 text-white font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Use local simulated market engine"
          >
            SIM
          </button>
          <button
            onClick={() => onChangeMarketMode('live')}
            className={`px-2 py-0.5 rounded flex items-center gap-1 transition-colors ${
              marketMode === 'live'
                ? liveFeedStatus === 'error'
                  ? 'bg-rose-600/80 text-white font-semibold'
                  : 'bg-emerald-600 text-white font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Stream real-time crypto prices, candles, and order book from public exchanges"
          >
            <Radio className={`w-2.5 h-2.5 ${marketMode === 'live' && liveFeedStatus === 'connecting' ? 'animate-pulse' : ''}`} />
            <span>
              {marketMode === 'live'
                ? liveFeedStatus === 'connected' && liveFeedSource
                  ? `LIVE · ${liveFeedSource}`
                  : liveFeedStatus === 'connecting'
                    ? 'SYNCING...'
                    : liveFeedStatus === 'error'
                      ? 'LIVE ERR'
                      : 'LIVE'
                : 'LIVE'}
            </span>
          </button>
        </div>

        {/* Market Shock Simulation triggers (only shown in simulated mode) */}
        {marketMode === 'simulated' && (
          <div className="hidden 2xl:flex items-center gap-1 bg-[#101726] border border-slate-800 px-1.5 py-0.5 rounded">
            <span className="text-[9px] text-slate-500 uppercase mr-0.5">Shock</span>
            <button
              onClick={() => onTriggerShock('bull_surge')}
              title="Inject Sudden Bull Momentum (+2.8%)"
              className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-950/60 text-emerald-400 hover:bg-emerald-900/80 border border-emerald-800/40"
            >
              +2.8%
            </button>
            <button
              onClick={() => onTriggerShock('flash_dip')}
              title="Inject Flash Liquidation Dip (-3.2%)"
              className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-950/60 text-rose-400 hover:bg-rose-900/80 border border-rose-800/40"
            >
              -3.2%
            </button>
            <button
              onClick={() => onTriggerShock('volatility_spike')}
              title="Inject Volatility Expansion"
              className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-950/60 text-amber-400 hover:bg-amber-900/80 border border-amber-800/40"
            >
              Vol
            </button>
          </div>
        )}

        {/* Paper Money Wallet & Faucet Opener */}
        <button
          onClick={onOpenPaperModal}
          className="flex items-center gap-2 bg-[#101b2d] hover:bg-[#14233c] border border-blue-500/40 hover:border-blue-400 px-2.5 py-1 rounded-lg text-xs font-mono transition-all group"
          title="Open Paper Money Faucet & Simulation Settings"
        >
          <div className="p-1 rounded bg-blue-500/20 text-blue-400">
            <Wallet className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-left leading-tight">
            <div className="flex items-center gap-1">
              <span className="text-[9px] text-slate-400 font-sans uppercase">Paper Wallet</span>
              <span className="text-[8px] bg-emerald-500/20 text-emerald-400 px-1 py-0.2 rounded font-sans font-bold">FAUCET</span>
            </div>
            <span className="text-xs font-bold text-white">${availableBalance.toFixed(2)}</span>
          </div>
        </button>

        {/* Portfolio Equity HUD */}
        <div className="hidden sm:flex items-center gap-3 bg-[#101726] border border-slate-800/90 px-3 py-1 rounded-lg text-xs">
          <div>
            <span className="text-[9px] text-slate-400 uppercase block">Total Equity</span>
            <span className="text-white font-bold text-xs">${totalEquity.toFixed(2)}</span>
          </div>

          <div className="border-l border-slate-800 pl-2">
            <span className="text-[9px] text-slate-400 uppercase block">Unrealized PnL</span>
            <span className={`font-bold text-xs ${unrealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {unrealizedPnL >= 0 ? '+' : ''}${unrealizedPnL.toFixed(2)}
            </span>
          </div>

          <button
            onClick={onOpenPaperModal}
            title="Reset Paper Portfolio or Configure Simulation"
            className="p-1 text-slate-500 hover:text-slate-300 rounded hover:bg-slate-800"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>

        {/* Auto Trade Master Toggle */}
        <button
          onClick={onToggleAutoTrade}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded font-bold text-[11px] transition-all border ${
            autoTradeEnabled
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${autoTradeEnabled ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
          <span>{autoTradeEnabled ? 'AUTO ON' : 'AUTO OFF'}</span>
        </button>
      </div>
    </header>
  );
};
