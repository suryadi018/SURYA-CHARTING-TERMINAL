import React, { useState } from 'react';
import { RotateCcw, Sliders, X } from 'lucide-react';
import { createIndicatorInstance } from '../lib/indicators';
import type { IndicatorConfig, PriceSource } from '../types/terminal';

interface IndicatorEditorModalProps {
  indicator: IndicatorConfig | null;
  onClose: () => void;
  onSave: (updated: IndicatorConfig) => void;
}

const SOURCE_OPTIONS: { value: PriceSource; label: string }[] = [
  { value: 'close', label: 'Close' },
  { value: 'open', label: 'Open' },
  { value: 'high', label: 'High' },
  { value: 'low', label: 'Low' },
  { value: 'hl2', label: 'HL2 ((H+L)/2)' },
  { value: 'hlc3', label: 'HLC3 ((H+L+C)/3)' },
  { value: 'ohlc4', label: 'OHLC4 ((O+H+L+C)/4)' },
];

const QUICK_SWATCHES = ['#2962FF', '#00FF00', '#FF0000', '#F59E0B', '#06B6D4', '#A855F7', '#EC4899', '#FFFFFF'];

export function IndicatorEditorModal({ indicator, onClose, onSave }: IndicatorEditorModalProps) {
  const [tab, setTab] = useState<'inputs' | 'style'>('inputs');
  const [draft, setDraft] = useState<IndicatorConfig | null>(indicator);

  React.useEffect(() => {
    setDraft(indicator ? { ...indicator, params: { ...indicator.params } } : null);
    setTab('inputs');
  }, [indicator]);

  React.useEffect(() => {
    if (!indicator) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [indicator, onClose]);

  if (!draft) return null;

  const handleResetDefaults = () => {
    const fresh = createIndicatorInstance(draft.id);
    setDraft({
      ...fresh,
      instanceId: draft.instanceId,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-label={`Configure ${draft.name}`}
    >
      <div className="w-full max-w-md bg-[#0D131F] border border-slate-700 rounded-lg overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
            <h3 className="font-display text-sm font-semibold text-slate-100 truncate">
              {draft.name}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close indicator settings"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-100 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* TradingView-style Inputs / Style Tabs */}
        <div className="flex border-b border-slate-800 bg-[#090E18] px-4">
          <button
            type="button"
            onClick={() => setTab('inputs')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              tab === 'inputs'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Inputs
          </button>
          <button
            type="button"
            onClick={() => setTab('style')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              tab === 'style'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Style
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-xs max-h-[65vh] overflow-y-auto">
          {tab === 'inputs' ? (
            <>
              <label className="block">
                <span className="text-slate-400">Price Source</span>
                <select
                  aria-label="Indicator Price Source"
                  value={draft.source || 'close'}
                  onChange={(e) => setDraft({ ...draft, source: e.target.value as PriceSource })}
                  className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-3 py-2 text-slate-100"
                >
                  {SOURCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              {Object.entries(draft.params).map(([key, val]) => (
                <label key={key} className="block">
                  <span className="text-slate-400 capitalize">{key}</span>
                  <input
                    type="number"
                    step="any"
                    aria-label={`Parameter ${key}`}
                    value={val}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        params: { ...draft.params, [key]: Number(e.target.value) },
                      })
                    }
                    className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-3 py-2 font-mono text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </label>
              ))}
            </>
          ) : (
            <>
              <div>
                <span className="text-slate-400 block mb-1.5">Primary Line Color</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Indicator Primary Color"
                    value={draft.color}
                    onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                    className="w-10 h-9 bg-[#131B2B] border border-slate-700 rounded p-0.5 cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Color ${hex}`}
                        onClick={() => setDraft({ ...draft, color: hex })}
                        className={`w-6 h-6 rounded border ${
                          draft.color.toUpperCase() === hex ? 'border-white scale-110' : 'border-slate-700'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {draft.secondaryColor !== undefined && (
                <label className="block">
                  <span className="text-slate-400">Secondary / Signal / Band Color</span>
                  <div className="mt-1 flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
                    <input
                      type="color"
                      aria-label="Indicator Secondary Color"
                      value={draft.secondaryColor}
                      onChange={(e) => setDraft({ ...draft, secondaryColor: e.target.value })}
                      className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                    />
                    <span className="font-mono text-slate-200">{draft.secondaryColor}</span>
                  </div>
                </label>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-400">Line Thickness</span>
                  <select
                    aria-label="Indicator Line Width"
                    value={draft.lineWidth || 2}
                    onChange={(e) => setDraft({ ...draft, lineWidth: Number(e.target.value) as 1 | 2 | 3 | 4 })}
                    className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-3 py-2 text-slate-100"
                  >
                    <option value={1}>1 px (Thin)</option>
                    <option value={2}>2 px (Default)</option>
                    <option value={3}>3 px (Medium)</option>
                    <option value={4}>4 px (Bold)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-slate-400">Line Style</span>
                  <select
                    aria-label="Indicator Line Style"
                    value={draft.lineStyle || 'solid'}
                    onChange={(e) => setDraft({ ...draft, lineStyle: e.target.value as 'solid' | 'dashed' | 'dotted' })}
                    className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-3 py-2 text-slate-100"
                  >
                    <option value="solid">Solid</option>
                    <option value="dashed">Dashed</option>
                    <option value="dotted">Dotted</option>
                  </select>
                </label>
              </div>

              <label className="flex items-center gap-2 text-slate-200 pt-1">
                <input
                  type="checkbox"
                  checked={draft.visible}
                  onChange={(e) => setDraft({ ...draft, visible: e.target.checked })}
                  className="rounded border-slate-700"
                />
                <span>Plot indicator on chart</span>
              </label>
            </>
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-800 bg-[#090E18]">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-300 hover:text-slate-100 bg-[#131B2B] border border-slate-700 rounded"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Defaults
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave(draft)}
              className="px-4 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
