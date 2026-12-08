import React, { useState } from 'react';
import { Palette, RotateCcw, X } from 'lucide-react';
import { CHART_APPEARANCE_PRESETS, DEFAULT_CHART_APPEARANCE } from '../lib/chartUtils';
import type { ChartAppearance } from '../types/terminal';

interface ChartColorModalProps {
  open: boolean;
  appearance: ChartAppearance;
  onClose: () => void;
  onSave: (next: ChartAppearance) => void;
}

export function ChartColorModal({ open, appearance, onClose, onSave }: ChartColorModalProps) {
  const [draft, setDraft] = useState<ChartAppearance>(appearance);

  React.useEffect(() => {
    if (open) setDraft(appearance);
  }, [open, appearance]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const updateField = <K extends keyof ChartAppearance>(key: K, val: ChartAppearance[K]) => {
    setDraft((prev) => ({ ...prev, presetId: 'custom', [key]: val }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-label="Chart Appearance & Color Settings"
    >
      <div className="w-full max-w-xl bg-[#0D131F] border border-slate-700 rounded-lg overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-amber-400" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              Chart Colors &amp; Canvas Appearance
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close chart color editor"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-100 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
          {/* Presets */}
          <div>
            <div className="text-slate-400 mb-2 font-medium">Quick Presets</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {Object.entries(CHART_APPEARANCE_PRESETS).map(([id, preset]) => {
                const active = draft.presetId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraft({ ...preset.config })}
                    className={`p-2.5 rounded border text-left transition-colors ${
                      active
                        ? 'bg-[#131B2B] border-amber-500 text-amber-300'
                        : 'bg-[#090E18] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-medium truncate">{preset.label}</div>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="w-3.5 h-3.5 rounded-xs border border-slate-600" style={{ backgroundColor: preset.config.background }} />
                      <span className="w-3.5 h-3.5 rounded-xs" style={{ backgroundColor: preset.config.upColor }} />
                      <span className="w-3.5 h-3.5 rounded-xs" style={{ backgroundColor: preset.config.downColor }} />
                      <span className="w-3.5 h-3.5 rounded-xs" style={{ backgroundColor: preset.config.textColor }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mini Live Candle Preview */}
          <div
            className="rounded border border-slate-700 p-3 flex items-center justify-between"
            style={{ backgroundColor: draft.background }}
          >
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="flex flex-col items-center">
                  <div className="w-0.5 h-2" style={{ backgroundColor: draft.wickUpColor }} />
                  <div
                    className="w-3.5 h-7 border"
                    style={{ backgroundColor: draft.upColor, borderColor: draft.borderUpColor }}
                  />
                  <div className="w-0.5 h-2" style={{ backgroundColor: draft.wickUpColor }} />
                </div>
                <div className="flex flex-col items-center">
                  <div className="w-0.5 h-2" style={{ backgroundColor: draft.wickDownColor }} />
                  <div
                    className="w-3.5 h-5 border"
                    style={{ backgroundColor: draft.downColor, borderColor: draft.borderDownColor }}
                  />
                  <div className="w-0.5 h-2" style={{ backgroundColor: draft.wickDownColor }} />
                </div>
              </div>
              <div>
                <div className="font-mono font-semibold" style={{ color: draft.textColor }}>
                  3,768.52 · Axis Preview
                </div>
                <div className="text-[11px] font-mono" style={{ color: draft.crosshairColor }}>
                  Grid: {draft.gridStyle} · Custom Theme
                </div>
              </div>
            </div>
          </div>

          {/* Canvas & Axis Colors */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-slate-400">Canvas Background</span>
              <div className="mt-1 flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
                <input
                  type="color"
                  aria-label="Canvas Background Color"
                  value={draft.background}
                  onChange={(e) => updateField('background', e.target.value)}
                  className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-slate-200">{draft.background}</span>
              </div>
            </label>

            <label className="block">
              <span className="text-slate-400">Price Axis Text</span>
              <div className="mt-1 flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
                <input
                  type="color"
                  aria-label="Price Axis Text Color"
                  value={draft.textColor}
                  onChange={(e) => updateField('textColor', e.target.value)}
                  className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-slate-200">{draft.textColor}</span>
              </div>
            </label>

            <label className="block">
              <span className="text-slate-400">Grid Line Color</span>
              <div className="mt-1 flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
                <input
                  type="color"
                  aria-label="Grid Line Color"
                  value={draft.gridColor}
                  onChange={(e) => updateField('gridColor', e.target.value)}
                  className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-slate-200">{draft.gridColor}</span>
              </div>
            </label>

            <label className="block">
              <span className="text-slate-400">Bull Candle Body</span>
              <div className="mt-1 flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
                <input
                  type="color"
                  aria-label="Bull Candle Body Color"
                  value={draft.upColor}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      presetId: 'custom',
                      upColor: val,
                      wickUpColor: val,
                      borderUpColor: val,
                    }));
                  }}
                  className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-slate-200">{draft.upColor}</span>
              </div>
            </label>

            <label className="block">
              <span className="text-slate-400">Bear Candle Body</span>
              <div className="mt-1 flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
                <input
                  type="color"
                  aria-label="Bear Candle Body Color"
                  value={draft.downColor}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      presetId: 'custom',
                      downColor: val,
                      wickDownColor: val,
                      borderDownColor: val,
                    }));
                  }}
                  className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-slate-200">{draft.downColor}</span>
              </div>
            </label>

            <label className="block">
              <span className="text-slate-400">Crosshair Color</span>
              <div className="mt-1 flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
                <input
                  type="color"
                  aria-label="Crosshair Color"
                  value={draft.crosshairColor}
                  onChange={(e) => updateField('crosshairColor', e.target.value)}
                  className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-slate-200">{draft.crosshairColor}</span>
              </div>
            </label>

            <label className="block">
              <span className="text-slate-400">Bull Wick</span>
              <div className="mt-1 flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
                <input
                  type="color"
                  aria-label="Bull Wick Color"
                  value={draft.wickUpColor}
                  onChange={(e) => updateField('wickUpColor', e.target.value)}
                  className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-slate-200">{draft.wickUpColor}</span>
              </div>
            </label>

            <label className="block">
              <span className="text-slate-400">Bear Wick</span>
              <div className="mt-1 flex items-center gap-2 bg-[#131B2B] border border-slate-700 rounded px-2 py-1">
                <input
                  type="color"
                  aria-label="Bear Wick Color"
                  value={draft.wickDownColor}
                  onChange={(e) => updateField('wickDownColor', e.target.value)}
                  className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-slate-200">{draft.wickDownColor}</span>
              </div>
            </label>

            <label className="block">
              <span className="text-slate-400">Grid Line Style</span>
              <select
                value={draft.gridStyle}
                onChange={(e) => updateField('gridStyle', e.target.value as ChartAppearance['gridStyle'])}
                className="mt-1 w-full bg-[#131B2B] border border-slate-700 rounded px-2.5 py-2 text-slate-100"
              >
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
                <option value="solid">Solid</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-slate-300 pt-1">
            <input
              type="checkbox"
              checked={draft.watermarkVisible}
              onChange={(e) => updateField('watermarkVisible', e.target.checked)}
              className="rounded border-slate-700"
            />
            <span>Show subtle pair watermark on canvas</span>
          </label>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-800 bg-[#090E18]">
          <button
            type="button"
            onClick={() => setDraft({ ...DEFAULT_CHART_APPEARANCE })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-300 hover:text-slate-100 bg-[#131B2B] border border-slate-700 rounded"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Default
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
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="px-4 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded"
            >
              Apply Chart Colors
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
