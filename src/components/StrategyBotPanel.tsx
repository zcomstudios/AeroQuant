import React, { useState } from 'react';
import {
  AlgorithmicStrategy,
  CustomRule,
  StrategyType,
} from '../types/trading';
import {
  Bot,
  Play,
  Pause,
  Sliders,
  Plus,
  ShieldCheck,
  TrendingUp,
  Percent,
  BarChart3,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface StrategyBotPanelProps {
  strategies: AlgorithmicStrategy[];
  autoTradeEnabled: boolean;
  onToggleAutoTrade: () => void;
  onToggleStrategy: (strategyId: string) => void;
  onUpdateStrategy: (strategy: AlgorithmicStrategy) => void;
  onCreateStrategy: (strategy: AlgorithmicStrategy) => void;
}

export const StrategyBotPanel: React.FC<StrategyBotPanelProps> = ({
  strategies,
  autoTradeEnabled,
  onToggleAutoTrade,
  onToggleStrategy,
  onUpdateStrategy,
  onCreateStrategy,
}) => {
  const [selectedStrategy, setSelectedStrategy] = useState<AlgorithmicStrategy | null>(null);
  const [isEditingParams, setIsEditingParams] = useState<boolean>(false);
  const [isCreatingCustom, setIsCreatingCustom] = useState<boolean>(false);

  // Custom strategy form state
  const [customName, setCustomName] = useState('Quant Alpha Momentum');
  const [customDesc, setCustomDesc] = useState('Custom multi-condition execution logic');
  const [customRuleA, setCustomRuleA] = useState<'rsi' | 'price' | 'ema9' | 'ema21' | 'predictedDrift'>('rsi');
  const [customOp, setCustomOp] = useState<'>' | '<' | 'crosses_above' | 'crosses_below'>('<');
  const [customVal, setCustomVal] = useState<number>(30);
  const [customAction, setCustomAction] = useState<'BUY' | 'SELL'>('BUY');
  const [customPositionSize, setCustomPositionSize] = useState<number>(20);
  const [customSL, setCustomSL] = useState<number>(1.5);
  const [customTP, setCustomTP] = useState<number>(3.5);

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const newStrategy: AlgorithmicStrategy = {
      id: 'custom-' + Date.now(),
      name: customName,
      description: customDesc,
      type: 'custom',
      enabled: true,
      timeframe: '1m',
      risk: {
        stopLossPct: customSL,
        takeProfitPct: customTP,
        positionSizePct: customPositionSize,
        leverage: 3,
      },
      customRules: [
        {
          id: 'rule-1',
          indicatorA: customRuleA,
          operator: customOp,
          indicatorB: 'value',
          staticValue: customVal,
          action: customAction,
        },
      ],
      params: {},
      stats: {
        totalTrades: 0,
        winningTrades: 0,
        totalPnL: 0,
        winRate: 0,
        profitFactor: 0,
        lastAction: 'HOLD',
      },
    };
    onCreateStrategy(newStrategy);
    setIsCreatingCustom(false);
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0e17] text-slate-200 select-none">
      {/* Master Control Bar */}
      <div className="px-4 py-3 bg-[#0e1424] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600/20 text-blue-400 rounded-lg border border-blue-500/30">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white tracking-tight">Algorithmic Strategy Engine</h2>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                autoTradeEnabled
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 animate-pulse'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}>
                {autoTradeEnabled ? '● AUTO-EXECUTION ACTIVE' : '○ ENGINE IDLE'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Evaluates technical indicators & predictive cones to automatically enter and manage trades.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCreatingCustom(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-blue-400" />
            <span>New Custom Strategy</span>
          </button>

          <button
            onClick={onToggleAutoTrade}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs tracking-wider transition-all shadow-md ${
              autoTradeEnabled
                ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-950/40'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/40'
            }`}
          >
            {autoTradeEnabled ? (
              <>
                <Pause className="w-4 h-4" />
                <span>PAUSE AUTO-TRADE</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>START AUTO-TRADE</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Strategies Grid */}
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto max-h-[500px]">
        {strategies.map(strat => {
          const isSelected = selectedStrategy?.id === strat.id;

          return (
            <div
              key={strat.id}
              className={`rounded-xl p-3.5 border transition-all flex flex-col justify-between ${
                strat.enabled
                  ? 'bg-[#0f172a]/90 border-blue-800/50 shadow-lg shadow-blue-950/20'
                  : 'bg-[#0b0f19] border-slate-800/80 opacity-75'
              }`}
            >
              <div>
                {/* Header & Toggle */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="font-bold text-xs text-white flex items-center gap-1.5">
                      {strat.name}
                      {strat.type === 'ai_cone_forecast' && (
                        <span className="text-[9px] bg-blue-500/20 text-blue-300 border border-blue-400/40 px-1 py-0.2 rounded font-mono font-normal">
                          CONE AI
                        </span>
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                      {strat.description}
                    </p>
                  </div>

                  <button
                    onClick={() => onToggleStrategy(strat.id)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      strat.enabled ? 'bg-blue-600' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        strat.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Risk Parameters Chips */}
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono my-2.5">
                  <span className="bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded text-slate-300">
                    SL: -{strat.risk.stopLossPct}%
                  </span>
                  <span className="bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded text-emerald-400">
                    TP: +{strat.risk.takeProfitPct}%
                  </span>
                  <span className="bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded text-amber-300">
                    Size: {strat.risk.positionSizePct}%
                  </span>
                  <span className="bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded text-sky-400">
                    {strat.risk.leverage}x Lev
                  </span>
                </div>

                {/* Live Performance Stats */}
                <div className="grid grid-cols-3 gap-2 py-2 border-t border-slate-800/80 text-[11px] font-mono">
                  <div>
                    <span className="text-slate-500 block text-[9px] uppercase">Win Rate</span>
                    <span className="font-semibold text-emerald-400">{strat.stats.winRate}%</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[9px] uppercase">Profit Factor</span>
                    <span className="font-semibold text-slate-200">{strat.stats.profitFactor}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[9px] uppercase">Total PnL</span>
                    <span className={strat.stats.totalPnL >= 0 ? 'font-semibold text-emerald-400' : 'font-semibold text-rose-400'}>
                      ${strat.stats.totalPnL.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] mt-2">
                <span className="text-slate-400 text-[10px] flex items-center gap-1">
                  Status: <span className={strat.enabled ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                    {strat.enabled ? 'Listening for Signals' : 'Disabled'}
                  </span>
                </span>

                <button
                  onClick={() => {
                    setSelectedStrategy(strat);
                    setIsEditingParams(true);
                  }}
                  className="flex items-center gap-1 text-slate-400 hover:text-blue-400 px-2 py-1 rounded hover:bg-slate-800 transition-colors"
                >
                  <Sliders className="w-3 h-3" />
                  <span>Configure</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Strategy Config Modal */}
      {isEditingParams && selectedStrategy && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-[#0f172a] border border-slate-700 rounded-xl p-5 max-w-md w-full shadow-2xl">
            <h3 className="text-sm font-bold text-white mb-1">
              Configure {selectedStrategy.name}
            </h3>
            <p className="text-xs text-slate-400 mb-4">{selectedStrategy.description}</p>

            <div className="space-y-3 text-xs font-mono">
              <div className="flex justify-between items-center">
                <span className="text-slate-300">Stop Loss (%)</span>
                <input
                  type="number"
                  step="0.1"
                  value={selectedStrategy.risk.stopLossPct}
                  onChange={e =>
                    setSelectedStrategy({
                      ...selectedStrategy,
                      risk: { ...selectedStrategy.risk, stopLossPct: Number(e.target.value) },
                    })
                  }
                  className="w-20 bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-right text-rose-400"
                />
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-300">Take Profit (%)</span>
                <input
                  type="number"
                  step="0.1"
                  value={selectedStrategy.risk.takeProfitPct}
                  onChange={e =>
                    setSelectedStrategy({
                      ...selectedStrategy,
                      risk: { ...selectedStrategy.risk, takeProfitPct: Number(e.target.value) },
                    })
                  }
                  className="w-20 bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-right text-emerald-400"
                />
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-300">Position Size (% of Capital)</span>
                <input
                  type="number"
                  step="1"
                  min="5"
                  max="100"
                  value={selectedStrategy.risk.positionSizePct}
                  onChange={e =>
                    setSelectedStrategy({
                      ...selectedStrategy,
                      risk: { ...selectedStrategy.risk, positionSizePct: Number(e.target.value) },
                    })
                  }
                  className="w-20 bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-right text-amber-400"
                />
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-300">Leverage Cross</span>
                <select
                  value={selectedStrategy.risk.leverage}
                  onChange={e =>
                    setSelectedStrategy({
                      ...selectedStrategy,
                      risk: { ...selectedStrategy.risk, leverage: Number(e.target.value) },
                    })
                  }
                  className="w-20 bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-right text-slate-200"
                >
                  <option value={1}>1x</option>
                  <option value={2}>2x</option>
                  <option value={3}>3x</option>
                  <option value={5}>5x</option>
                  <option value={10}>10x</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setIsEditingParams(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateStrategy(selectedStrategy);
                  setIsEditingParams(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Custom Strategy Modal */}
      {isCreatingCustom && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveCustom}
            className="bg-[#0f172a] border border-slate-700 rounded-xl p-5 max-w-lg w-full shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-400" />
              Build Custom Algorithmic Strategy
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Strategy Name</label>
                <input
                  type="text"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  className="w-full bg-[#1e293b] border border-slate-700 rounded px-3 py-1.5 text-white focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Description</label>
                <input
                  type="text"
                  value={customDesc}
                  onChange={e => setCustomDesc(e.target.value)}
                  className="w-full bg-[#1e293b] border border-slate-700 rounded px-3 py-1.5 text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Rule Builder */}
              <div className="p-3 bg-[#131b2e] border border-slate-800 rounded-lg space-y-2">
                <span className="text-[11px] font-semibold text-slate-300 block">Trigger Rule:</span>
                <div className="grid grid-cols-4 gap-2 font-mono">
                  <select
                    value={customRuleA}
                    onChange={e => setCustomRuleA(e.target.value as any)}
                    className="bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-slate-200"
                  >
                    <option value="rsi">RSI</option>
                    <option value="price">Price</option>
                    <option value="ema9">EMA(9)</option>
                    <option value="ema21">EMA(21)</option>
                    <option value="predictedDrift">Cone Drift %</option>
                  </select>

                  <select
                    value={customOp}
                    onChange={e => setCustomOp(e.target.value as any)}
                    className="bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-slate-200"
                  >
                    <option value="<">is less than (&lt;)</option>
                    <option value=">">is greater than (&gt;)</option>
                    <option value="crosses_above">crosses above</option>
                    <option value="crosses_below">crosses below</option>
                  </select>

                  <input
                    type="number"
                    step="any"
                    value={customVal}
                    onChange={e => setCustomVal(Number(e.target.value))}
                    className="bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-slate-200 text-center"
                  />

                  <select
                    value={customAction}
                    onChange={e => setCustomAction(e.target.value as any)}
                    className={`border rounded px-2 py-1 font-bold ${
                      customAction === 'BUY'
                        ? 'bg-emerald-950/60 border-emerald-600 text-emerald-400'
                        : 'bg-rose-950/60 border-rose-600 text-rose-400'
                    }`}
                  >
                    <option value="BUY">→ BUY / LONG</option>
                    <option value="SELL">→ SELL / SHORT</option>
                  </select>
                </div>
              </div>

              {/* Risk Settings */}
              <div className="grid grid-cols-3 gap-2 font-mono">
                <div>
                  <span className="text-[10px] text-slate-400 block">Take Profit %</span>
                  <input
                    type="number"
                    step="0.1"
                    value={customTP}
                    onChange={e => setCustomTP(Number(e.target.value))}
                    className="w-full bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-emerald-400"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Stop Loss %</span>
                  <input
                    type="number"
                    step="0.1"
                    value={customSL}
                    onChange={e => setCustomSL(Number(e.target.value))}
                    className="w-full bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-rose-400"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Capital %</span>
                  <input
                    type="number"
                    step="1"
                    value={customPositionSize}
                    onChange={e => setCustomPositionSize(Number(e.target.value))}
                    className="w-full bg-[#1e293b] border border-slate-700 rounded px-2 py-1 text-amber-400"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCreatingCustom(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 font-bold text-xs"
              >
                Deploy Custom Bot
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
