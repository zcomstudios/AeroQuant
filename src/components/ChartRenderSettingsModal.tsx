import React from 'react';
import { ChartSettings, PredictionModelType } from '../types/trading';
import {
  Settings,
  Sparkles,
  TrendingUp,
  Layers,
  Eye,
  Check,
  Activity,
  BarChart2,
  Maximize2,
  Compass,
  Zap,
  RotateCcw,
} from 'lucide-react';

interface ChartRenderSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ChartSettings;
  onUpdateSettings: (newSettings: Partial<ChartSettings>) => void;
  onResetScale?: () => void;
}

export const ChartRenderSettingsModal: React.FC<ChartRenderSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onResetScale,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 select-none animate-in fade-in duration-150">
      <div className="bg-[#0b101c] border border-blue-900/60 rounded-xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] font-mono text-xs">
        {/* Modal Header */}
        <div className="px-4 py-3 bg-[#0e1628] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-blue-600/20 text-blue-400 rounded-lg border border-blue-500/30">
              <Settings className="w-4 h-4 animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white tracking-tight font-sans">Chart Settings</h2>
                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  CONFIG
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-sans">
                Prediction overlays, delta vectors, indicator layers &amp; display
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-xs"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs font-sans">
          {/* SECTION 1: PREDICTIVE PRICE MARKERS & DELTA VECTOR LINES (USER REQUESTED FEATURES) */}
          <div className="p-4 rounded-xl bg-[#0f172a] border border-blue-800/40 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-white text-xs">Predictive Price Overlays & Difference Vectors</h3>
              </div>
              <span className="text-[10px] text-cyan-400 font-mono font-semibold">AI MODEL TELEMETRY</span>
            </div>

            {/* Toggle 1: Overlapping Predicted Value Visual Markers */}
            <label className="flex items-start gap-3 p-2.5 rounded-lg bg-[#141e33] hover:bg-[#18243d] border border-slate-800/80 transition-colors cursor-pointer group">
              <input
                type="checkbox"
                checked={settings.showPredictedOverlapMarkers}
                onChange={e => onUpdateSettings({ showPredictedOverlapMarkers: e.target.checked })}
                className="accent-cyan-500 rounded w-4 h-4 mt-0.5 shrink-0"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-100 group-hover:text-cyan-300 transition-colors">
                    Predicted Price Overlap Markers
                  </span>
                  <div className="flex items-center gap-1 font-mono text-[10px]">
                    <span className="w-2.5 h-2.5 bg-cyan-400 rotate-45 inline-block"></span>
                    <span className="text-cyan-300">Marker Glyph</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  Renders distinct visual diamond markers for all predicted prices directly overlapping with the actual candlestick values, allowing direct visual comparison between model projections and verified reality.
                </p>
              </div>
            </label>

            {/* Toggle 2: Actual vs Predicted Difference Dotted Vertical Lines (Orange / Cyan) */}
            <label className="flex items-start gap-3 p-2.5 rounded-lg bg-[#141e33] hover:bg-[#18243d] border border-slate-800/80 transition-colors cursor-pointer group">
              <input
                type="checkbox"
                checked={settings.showPredictionDeltaDottedLines}
                onChange={e => onUpdateSettings({ showPredictionDeltaDottedLines: e.target.checked })}
                className="accent-cyan-500 rounded w-4 h-4 mt-0.5 shrink-0"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-100 group-hover:text-cyan-300 transition-colors">
                    Actual vs. Predicted Difference Vectors (Dotted Lines)
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-[10px]">
                    <span className="text-cyan-400 font-bold">Cyan (Pred &gt; Act)</span>
                    <span className="text-slate-500">/</span>
                    <span className="text-orange-400 font-bold">Orange (Pred &lt; Act)</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  Renders a dotted vertical line connecting the actual close price to the predicted price. Automatically colored <span className="text-cyan-400 font-semibold font-mono">Cyan</span> if the prediction was higher than actual, and <span className="text-orange-400 font-semibold font-mono">Orange</span> if lower than actual.
                </p>
              </div>
            </label>
          </div>

          {/* SECTION 2: CONE OF UNCERTAINTY & EXTRAPOLATION */}
          <div className="p-4 rounded-xl bg-[#0f172a] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-400" />
                <h3 className="font-bold text-white text-xs">The Cone of Uncertainty & Trajectory Paths</h3>
              </div>
              <span className="text-[10px] text-blue-400 font-mono font-semibold">FUTURE PROJECTION</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <label className="flex items-center gap-2.5 p-2 rounded-lg bg-[#131b2f] hover:bg-[#18233c] cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={settings.showConeOfUncertainty}
                  onChange={e => onUpdateSettings({ showConeOfUncertainty: e.target.checked })}
                  className="accent-blue-500 rounded"
                />
                <div>
                  <span className="font-medium text-xs block text-slate-200">Cone of Uncertainty Envelope</span>
                  <span className="text-[10px] text-slate-400">95% &amp; 70% expanding confidence bands</span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2 rounded-lg bg-[#131b2f] hover:bg-[#18233c] cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={settings.showMedianTrendPath}
                  onChange={e => onUpdateSettings({ showMedianTrendPath: e.target.checked })}
                  className="accent-blue-500 rounded"
                />
                <div>
                  <span className="font-medium text-xs block text-slate-200">Expected Mean Trajectory</span>
                  <span className="text-[10px] text-blue-300 font-mono">Dashed Vivid Blue (#2979ff)</span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2 rounded-lg bg-[#131b2f] hover:bg-[#18233c] cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={settings.showBullBearScenarios}
                  onChange={e => onUpdateSettings({ showBullBearScenarios: e.target.checked })}
                  className="accent-blue-500 rounded"
                />
                <div>
                  <span className="font-medium text-xs block text-slate-200">Bull / Bear Scenario Channels</span>
                  <span className="text-[10px] text-emerald-400 font-mono">Dashed #00e676 / #ff1744</span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2 rounded-lg bg-[#131b2f] hover:bg-[#18233c] cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={settings.showMonteCarloFan}
                  onChange={e => onUpdateSettings({ showMonteCarloFan: e.target.checked })}
                  className="accent-blue-500 rounded"
                />
                <div>
                  <span className="font-medium text-xs block text-slate-200">Monte Carlo Random Walks</span>
                  <span className="text-[10px] text-slate-400 font-mono">Stochastic simulation fan (8 paths)</span>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 font-mono">
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Extrapolation Engine</span>
                <select
                  value={settings.predictionModel}
                  onChange={e => onUpdateSettings({ predictionModel: e.target.value as PredictionModelType })}
                  className="w-full bg-[#131b2f] border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200 text-xs focus:outline-none"
                >
                  <option value="momentum_drift">Momentum Drift (Linear &amp; EMA)</option>
                  <option value="monte_carlo">Monte Carlo Random Walks</option>
                  <option value="mean_reversion">Mean Reversion (Ornstein-Uhlenbeck)</option>
                  <option value="volatility_breakout">Volatility Breakout Cone</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] text-slate-400">Forecast Horizon Length</span>
                  <span className="text-blue-400 font-bold text-xs">+{settings.horizonLength} bars</span>
                </div>
                <input
                  type="range"
                  min="15"
                  max="60"
                  step="5"
                  value={settings.horizonLength}
                  onChange={e => onUpdateSettings({ horizonLength: Number(e.target.value) })}
                  className="w-full accent-blue-500 cursor-pointer mt-1"
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: TECHNICAL INDICATORS & OVERLAYS */}
          <div className="p-4 rounded-xl bg-[#0f172a] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-400" />
                <h3 className="font-bold text-white text-xs">Technical Indicators &amp; Oscillators</h3>
              </div>
              <span className="text-[10px] text-purple-400 font-mono font-semibold">QUANT SIGNALS</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showEma9}
                  onChange={e => onUpdateSettings({ showEma9: e.target.checked })}
                  className="accent-sky-400 rounded"
                />
                <span className="text-xs font-mono font-semibold text-sky-400">EMA 9 Fast</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showEma21}
                  onChange={e => onUpdateSettings({ showEma21: e.target.checked })}
                  className="accent-amber-400 rounded"
                />
                <span className="text-xs font-mono font-semibold text-amber-400">EMA 21 Trend</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showEma50}
                  onChange={e => onUpdateSettings({ showEma50: e.target.checked })}
                  className="accent-purple-400 rounded"
                />
                <span className="text-xs font-mono font-semibold text-purple-400">EMA 50 Swing</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showEma200}
                  onChange={e => onUpdateSettings({ showEma200: e.target.checked })}
                  className="accent-orange-400 rounded"
                />
                <span className="text-xs font-mono font-semibold text-orange-400">EMA 200 Macro</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showSma20}
                  onChange={e => onUpdateSettings({ showSma20: e.target.checked })}
                  className="accent-pink-400 rounded"
                />
                <span className="text-xs font-mono font-semibold text-pink-400">SMA 20</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showVwap}
                  onChange={e => onUpdateSettings({ showVwap: e.target.checked })}
                  className="accent-violet-400 rounded"
                />
                <span className="text-xs font-mono font-semibold text-violet-400">VWAP</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showSupertrend}
                  onChange={e => onUpdateSettings({ showSupertrend: e.target.checked })}
                  className="accent-emerald-400 rounded"
                />
                <span className="text-xs font-mono font-semibold text-emerald-400">Supertrend</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showBollingerBands}
                  onChange={e => onUpdateSettings({ showBollingerBands: e.target.checked })}
                  className="accent-cyan-400 rounded"
                />
                <span className="text-xs font-mono font-semibold text-cyan-400">Bollinger</span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer col-span-2">
                <input
                  type="checkbox"
                  checked={settings.showVolume}
                  onChange={e => onUpdateSettings({ showVolume: e.target.checked })}
                  className="accent-slate-400 rounded"
                />
                <span className="text-xs font-mono font-semibold text-slate-300">Volume Histogram</span>
              </label>

              <div className="col-span-2 flex items-center justify-between p-2 rounded-lg bg-[#131b2f] font-mono">
                <span className="text-slate-400 text-xs">Sub-Chart:</span>
                <div className="flex gap-1">
                  {(['none', 'rsi', 'macd', 'atr'] as const).map(osc => (
                    <button
                      key={osc}
                      onClick={() => onUpdateSettings({ subChart: osc })}
                      className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                        settings.subChart === osc ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      {osc}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 4: APPEARANCE, TOUCH SCALE ZOOM & GESTURES */}
          <div className="p-4 rounded-xl bg-[#0f172a] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-emerald-400" />
                <h3 className="font-bold text-white text-xs">Scale Zoom &amp; Touch Gesture Engine</h3>
              </div>
              <span className="text-[10px] text-emerald-400 font-mono font-semibold">TOUCH PINCH TO SCALE</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-300">
              <div className="p-2.5 rounded-lg bg-[#131b2f] border border-slate-800 space-y-1">
                <span className="font-bold text-xs text-white flex items-center gap-1.5">
                  <Maximize2 className="w-3.5 h-3.5 text-blue-400" />
                  Scale-Altering Pinch Gestures
                </span>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Pinching on touchscreen devices directly recalculates and alters the time resolution scale (<span className="text-blue-300 font-mono font-bold">visible bars count</span>) and vertical price amplitude, avoiding visual pixel distortion.
                </p>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 p-2 rounded-lg bg-[#131b2f] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.showGridLines}
                    onChange={e => onUpdateSettings({ showGridLines: e.target.checked })}
                    className="accent-blue-500 rounded"
                  />
                  <div>
                    <span className="text-xs font-semibold text-slate-200">Show Coordinate Grid Lines</span>
                    <span className="text-[10px] text-slate-400 block">Price horizontal &amp; time vertical grid</span>
                  </div>
                </label>

                <div className="flex items-center justify-between p-2 rounded-lg bg-[#131b2f]">
                  <span className="text-xs text-slate-300">Candle Style:</span>
                  <div className="flex gap-1 font-mono text-[10px]">
                    {(['filled', 'hollow', 'bars'] as const).map(style => (
                      <button
                        key={style}
                        onClick={() => onUpdateSettings({ candleStyle: style })}
                        className={`px-2 py-0.5 rounded capitalize ${
                          settings.candleStyle === style ? 'bg-blue-600 text-white font-bold' : 'text-slate-400'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-[#0a0e17] border-t border-slate-800 flex items-center justify-between">
          {onResetScale && (
            <button
              onClick={onResetScale}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Scale &amp; Viewport</span>
            </button>
          )}

          <button
            onClick={onClose}
            className="px-5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs font-sans transition-colors ml-auto"
          >
            Apply &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
};
