import React, { useEffect, useState } from 'react';
import { Pencil, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_DRAWING_VISIBILITY,
  DEFAULT_TRADINGVIEW_FIB_SLOTS,
  TRADINGVIEW_COLOR_PALETTE,
  getDefaultColorForTool,
  getToolDisplayName,
  parseFibRatioInput,
} from '../lib/drawingUtils';
import type { DrawingObject, DrawingVisibility, FibLevelConfig } from '../types/terminal';

interface DrawingSettingsModalProps {
  drawing: DrawingObject | null;
  decimals: number;
  initialTab?: 'style' | 'text' | 'coordinates' | 'visibility';
  onClose: () => void;
  onSave: (updated: DrawingObject) => void;
}

function buildInitialFibSlots(drawing: DrawingObject): FibLevelConfig[] {
  if (drawing.fibConfigs && drawing.fibConfigs.length > 0) {
    return drawing.fibConfigs.map((s) => ({ ...s }));
  }
  return DEFAULT_TRADINGVIEW_FIB_SLOTS.map((s) => ({ ...s }));
}

export function DrawingSettingsModal({
  drawing,
  decimals,
  initialTab = 'style',
  onClose,
  onSave,
}: DrawingSettingsModalProps) {
  const [tab, setTab] = useState<'style' | 'text' | 'coordinates' | 'visibility'>(initialTab);
  const [draft, setDraft] = useState<DrawingObject | null>(drawing);
  const [ratioTextMap, setRatioTextMap] = useState<Record<number, string>>({});

  useEffect(() => {
    if (drawing) {
      const isFib = drawing.type === 'fibonacci' || drawing.type === 'fib_extension';
      const slots = isFib ? buildInitialFibSlots(drawing) : drawing.fibConfigs;
      setDraft({
        ...drawing,
        points: drawing.points.map((p) => ({ ...p })),
        visibility: drawing.visibility ? { ...drawing.visibility } : { ...DEFAULT_DRAWING_VISIBILITY },
        fibConfigs: slots,
        fibTrendLineVisible: isFib ? (drawing.fibTrendLineVisible ?? true) : drawing.fibTrendLineVisible,
        fibTrendLineColor: isFib ? (drawing.fibTrendLineColor || '#787B86') : drawing.fibTrendLineColor,
        fibTrendLineStyle: isFib ? (drawing.fibTrendLineStyle || 'dashed') : drawing.fibTrendLineStyle,
        fibShowBackground: isFib ? (drawing.fibShowBackground ?? true) : drawing.fibShowBackground,
        fibBgOpacity: isFib ? (drawing.fibBgOpacity ?? 0.12) : drawing.fibBgOpacity,
        strokeWidth: isFib ? (drawing.strokeWidth || 1) : (drawing.strokeWidth || 2),
      });
      if (slots) {
        const nextText: Record<number, string> = {};
        slots.forEach((s, idx) => {
          nextText[idx] = String(s.ratio);
        });
        setRatioTextMap(nextText);
      }
      setTab(isFib && initialTab === 'text' ? 'style' : initialTab);
    } else {
      setDraft(null);
      setRatioTextMap({});
    }
  }, [drawing, initialTab]);

  useEffect(() => {
    if (!drawing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawing, onClose]);

  if (!draft) return null;

  const isFib = draft.type === 'fibonacci' || draft.type === 'fib_extension';
  const vis: DrawingVisibility = draft.visibility || DEFAULT_DRAWING_VISIBILITY;
  const fibSlots: FibLevelConfig[] = draft.fibConfigs || DEFAULT_TRADINGVIEW_FIB_SLOTS;

  const extendMode =
    draft.extendLeft && draft.extendRight
      ? 'both'
      : draft.extendLeft
      ? 'left'
      : draft.extendRight
      ? 'right'
      : 'none';

  const handleExtendChange = (val: string) => {
    setDraft({
      ...draft,
      extendLeft: val === 'left' || val === 'both',
      extendRight: val === 'right' || val === 'both',
    });
  };

  const handleSlotPatch = (idx: number, patch: Partial<FibLevelConfig>) => {
    const next = fibSlots.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setDraft({ ...draft, fibConfigs: next });
  };

  const handleReset = () => {
    const resetSlots = isFib ? DEFAULT_TRADINGVIEW_FIB_SLOTS.map((s) => ({ ...s })) : draft.fibConfigs;
    if (resetSlots) {
      const nextText: Record<number, string> = {};
      resetSlots.forEach((s, idx) => {
        nextText[idx] = String(s.ratio);
      });
      setRatioTextMap(nextText);
    }
    setDraft({
      ...draft,
      color: getDefaultColorForTool(draft.type),
      strokeWidth: isFib ? 1 : 2,
      lineStyle: 'solid',
      fillOpacity: 0.2,
      extendLeft: false,
      extendRight: false,
      showMiddlePoint: false,
      showPriceLabels: true,
      showStats: true,
      fontSize: 13,
      bold: false,
      italic: false,
      textAlign: 'center',
      fibConfigs: resetSlots,
      fibTrendLineVisible: isFib ? true : draft.fibTrendLineVisible,
      fibTrendLineColor: isFib ? '#787B86' : draft.fibTrendLineColor,
      fibTrendLineStyle: isFib ? 'dashed' : draft.fibTrendLineStyle,
      fibOneColor: null,
      fibShowBackground: isFib ? true : draft.fibShowBackground,
      fibBgOpacity: isFib ? 0.12 : draft.fibBgOpacity,
      visibility: { ...DEFAULT_DRAWING_VISIBILITY },
    });
  };

  const availableTabs = isFib
    ? (['style', 'coordinates', 'visibility'] as const)
    : (['style', 'text', 'coordinates', 'visibility'] as const);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-label={`${getToolDisplayName(draft.type)} settings`}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-[440px] bg-[#1E222D] border border-slate-700/90 rounded-lg overflow-hidden shadow-2xl text-slate-200">
        {/* Header matching TradingView screenshot */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/80">
          <div className="flex items-center gap-2">
            <h3 className="text-[15px] font-semibold text-white">
              {draft.type === 'fibonacci' ? 'Fib retracement' : getToolDisplayName(draft.type)}
            </h3>
            <Pencil className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <button
            type="button"
            aria-label="Close drawing settings"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Exact TradingView Tabs */}
        <div className="flex border-b border-slate-700/80 px-4 text-xs font-medium">
          {availableTabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-2.5 capitalize border-b-2 transition-colors ${
                tab === t
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 max-h-[65vh] overflow-y-auto text-xs">
          {tab === 'style' && isFib && (
            <div className="space-y-3.5">
              {/* Trend line */}
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    checked={draft.fibTrendLineVisible !== false}
                    onChange={(e) => setDraft({ ...draft, fibTrendLineVisible: e.target.checked })}
                    className="w-4 h-4 accent-white rounded"
                  />
                  <span>Trend line</span>
                </label>
                <div className="flex items-center gap-2 bg-[#131722] border border-slate-600/80 rounded px-2 py-1">
                  <input
                    type="color"
                    aria-label="Trend line color"
                    value={draft.fibTrendLineColor || '#787B86'}
                    onChange={(e) => setDraft({ ...draft, fibTrendLineColor: e.target.value })}
                    className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                  />
                  <select
                    aria-label="Trend line style"
                    value={draft.fibTrendLineStyle || 'dashed'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        fibTrendLineStyle: e.target.value as 'solid' | 'dashed' | 'dotted',
                      })
                    }
                    className="bg-transparent text-slate-200 text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="dashed" className="bg-[#131722]">---- Dashed</option>
                    <option value="solid" className="bg-[#131722]">—— Solid</option>
                    <option value="dotted" className="bg-[#131722]">···· Dotted</option>
                  </select>
                </div>
              </div>

              {/* Levels line */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-300">Levels line</span>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Levels line style"
                    value={draft.lineStyle || 'solid'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        lineStyle: e.target.value as 'solid' | 'dashed' | 'dotted',
                      })
                    }
                    className="bg-[#131722] border border-slate-600/80 rounded px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="solid">—— Solid</option>
                    <option value="dashed">---- Dashed</option>
                    <option value="dotted">···· Dotted</option>
                  </select>
                  <select
                    aria-label="Levels line width"
                    value={draft.strokeWidth || 1}
                    onChange={(e) =>
                      setDraft({ ...draft, strokeWidth: Number(e.target.value) as 1 | 2 | 3 | 4 })
                    }
                    className="bg-[#131722] border border-slate-600/80 rounded px-2 py-1.5 text-slate-100"
                  >
                    <option value={1}>1px</option>
                    <option value={2}>2px</option>
                    <option value={3}>3px</option>
                    <option value={4}>4px</option>
                  </select>
                </div>
              </div>

              {/* Extend */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-300">Extend</span>
                <select
                  aria-label="Extend lines"
                  value={extendMode}
                  onChange={(e) => handleExtendChange(e.target.value)}
                  className="w-48 bg-[#131722] border border-slate-600/80 rounded px-2.5 py-1.5 text-slate-100"
                >
                  <option value="none">Don&apos;t extend</option>
                  <option value="left">Extend left</option>
                  <option value="right">Extend right</option>
                  <option value="both">Extend both</option>
                </select>
              </div>

              {/* 24-Slot 2-Column TradingView Fib Levels Grid */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1">
                {fibSlots.map((slot, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      aria-label={`Enable Fib level ${slot.ratio}`}
                      checked={slot.enabled}
                      onChange={(e) => handleSlotPatch(idx, { enabled: e.target.checked })}
                      className="w-4 h-4 accent-white rounded shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`Fib ratio slot ${idx + 1}`}
                      value={ratioTextMap[idx] ?? String(slot.ratio)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setRatioTextMap((m) => ({ ...m, [idx]: raw }));
                        const parsed = parseFibRatioInput(raw, slot.ratio);
                        handleSlotPatch(idx, { ratio: parsed });
                      }}
                      onBlur={() => {
                        const parsed = parseFibRatioInput(ratioTextMap[idx] ?? String(slot.ratio), slot.ratio);
                        setRatioTextMap((m) => ({ ...m, [idx]: String(parsed) }));
                        handleSlotPatch(idx, { ratio: parsed });
                      }}
                      className={`w-full min-w-0 bg-[#131722] border border-slate-700 rounded px-2 py-1 font-mono text-xs focus:outline-none focus:border-[#2962FF] ${
                        slot.enabled ? 'text-slate-100' : 'text-slate-500'
                      }`}
                    />
                    <input
                      type="color"
                      aria-label={`Fib color slot ${idx + 1}`}
                      value={slot.color}
                      onChange={(e) => handleSlotPatch(idx, { color: e.target.value })}
                      className="w-7 h-7 p-0.5 bg-[#131722] border border-slate-700 rounded cursor-pointer shrink-0"
                    />
                  </div>
                ))}
              </div>

              {/* Use one color & Background opacity */}
              <div className="space-y-2.5 pt-2 border-t border-slate-700/70">
                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.fibOneColor)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          fibOneColor: e.target.checked ? (draft.fibOneColor || '#2962FF') : null,
                        })
                      }
                      className="w-4 h-4 accent-white rounded"
                    />
                    <span>Use one color</span>
                  </label>
                  <input
                    type="color"
                    aria-label="Unified Fibonacci color"
                    disabled={!draft.fibOneColor}
                    value={draft.fibOneColor || '#2962FF'}
                    onChange={(e) => setDraft({ ...draft, fibOneColor: e.target.value })}
                    className="w-8 h-7 bg-[#131722] border border-slate-600 rounded cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-200 shrink-0">
                    <input
                      type="checkbox"
                      checked={draft.fibShowBackground !== false}
                      onChange={(e) => setDraft({ ...draft, fibShowBackground: e.target.checked })}
                      className="w-4 h-4 accent-white rounded"
                    />
                    <span>Background</span>
                  </label>
                  <div className="flex items-center gap-2 flex-1 max-w-[200px]">
                    <input
                      type="range"
                      aria-label="Fibonacci background opacity"
                      min={0}
                      max={0.5}
                      step={0.02}
                      disabled={draft.fibShowBackground === false}
                      value={draft.fibBgOpacity ?? 0.12}
                      onChange={(e) => setDraft({ ...draft, fibBgOpacity: Number(e.target.value) })}
                      className="w-full accent-[#2962FF]"
                    />
                    <span className="font-mono text-[11px] text-slate-400 w-8 text-right">
                      {Math.round((draft.fibBgOpacity ?? 0.12) * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'style' && !isFib && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Line Color</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.color}
                    onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                    className="w-8 h-6 bg-transparent border border-slate-600 rounded cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-slate-400">{draft.color}</span>
                </div>
              </div>

              <div className="grid grid-cols-10 gap-1">
                {TRADINGVIEW_COLOR_PALETTE.slice(0, 20).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setDraft({ ...draft, color: hex })}
                    className={`w-full h-4 rounded-xs border ${
                      draft.color.toUpperCase() === hex ? 'border-white scale-105' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-400 block mb-1">Line Width</span>
                  <select
                    value={draft.strokeWidth || 2}
                    onChange={(e) =>
                      setDraft({ ...draft, strokeWidth: Number(e.target.value) as 1 | 2 | 3 | 4 })
                    }
                    className="w-full bg-[#131722] border border-slate-600 rounded px-2.5 py-1.5 text-slate-100"
                  >
                    <option value={1}>1 px</option>
                    <option value={2}>2 px</option>
                    <option value={3}>3 px</option>
                    <option value={4}>4 px</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-slate-400 block mb-1">Line Style</span>
                  <select
                    value={draft.lineStyle || 'solid'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        lineStyle: e.target.value as 'solid' | 'dashed' | 'dotted',
                      })
                    }
                    className="w-full bg-[#131722] border border-slate-600 rounded px-2.5 py-1.5 text-slate-100"
                  >
                    <option value="solid">Solid</option>
                    <option value="dashed">Dashed</option>
                    <option value="dotted">Dotted</option>
                  </select>
                </label>
              </div>

              {(draft.type === 'trendline' ||
                draft.type === 'ray' ||
                draft.type === 'extended_line' ||
                draft.type === 'info_line') && (
                <div className="space-y-2 pt-2 border-t border-slate-700/70">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.extendLeft)}
                      onChange={(e) => setDraft({ ...draft, extendLeft: e.target.checked })}
                      className="accent-[#2962FF]"
                    />
                    <span>Extend left line</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.extendRight)}
                      onChange={(e) => setDraft({ ...draft, extendRight: e.target.checked })}
                      className="accent-[#2962FF]"
                    />
                    <span>Extend right line</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.showMiddlePoint)}
                      onChange={(e) => setDraft({ ...draft, showMiddlePoint: e.target.checked })}
                      className="accent-[#2962FF]"
                    />
                    <span>Middle point</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.showPriceLabels !== false}
                      onChange={(e) => setDraft({ ...draft, showPriceLabels: e.target.checked })}
                      className="accent-[#2962FF]"
                    />
                    <span>Price labels</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.showStats !== false}
                      onChange={(e) => setDraft({ ...draft, showStats: e.target.checked })}
                      className="accent-[#2962FF]"
                    />
                    <span>Show stats (price delta, %, bars)</span>
                  </label>
                </div>
              )}

              {(draft.type === 'long_position' || draft.type === 'short_position') && (
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-700/70">
                  <label className="block">
                    <span className="text-slate-400 block mb-1">Account Size ($)</span>
                    <input
                      type="number"
                      value={draft.accountSize ?? 10000}
                      onChange={(e) => setDraft({ ...draft, accountSize: Number(e.target.value) })}
                      className="w-full bg-[#131722] border border-slate-600 rounded px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-400 block mb-1">Risk Amount ($)</span>
                    <input
                      type="number"
                      value={draft.riskAmount ?? 1000}
                      onChange={(e) => setDraft({ ...draft, riskAmount: Number(e.target.value) })}
                      className="w-full bg-[#131722] border border-slate-600 rounded px-2.5 py-1.5 font-mono text-slate-100"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {tab === 'text' && !isFib && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={draft.textColor || draft.color}
                  onChange={(e) => setDraft({ ...draft, textColor: e.target.value })}
                  className="w-8 h-7 bg-transparent border border-slate-600 rounded cursor-pointer"
                />
                <select
                  value={draft.fontSize || 13}
                  onChange={(e) => setDraft({ ...draft, fontSize: Number(e.target.value) })}
                  className="bg-[#131722] border border-slate-600 rounded px-2.5 py-1.5 text-slate-100"
                >
                  {[10, 12, 13, 14, 16, 18, 20, 24, 28].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}px
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, bold: !draft.bold })}
                  className={`px-2.5 py-1 rounded border font-bold ${
                    draft.bold
                      ? 'bg-[#2962FF] border-[#2962FF] text-white'
                      : 'bg-[#131722] border-slate-600 text-slate-300'
                  }`}
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, italic: !draft.italic })}
                  className={`px-2.5 py-1 rounded border italic ${
                    draft.italic
                      ? 'bg-[#2962FF] border-[#2962FF] text-white'
                      : 'bg-[#131722] border-slate-600 text-slate-300'
                  }`}
                >
                  I
                </button>
              </div>

              <textarea
                rows={4}
                placeholder="Add text..."
                value={draft.text || ''}
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                className="w-full bg-[#131722] border border-slate-600 rounded p-2.5 text-sm text-slate-100 focus:outline-none focus:border-[#2962FF]"
              />

              <div className="flex items-center justify-between">
                <span className="text-slate-400">Text alignment</span>
                <select
                  value={draft.textAlign || 'center'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      textAlign: e.target.value as 'left' | 'center' | 'right',
                    })
                  }
                  className="bg-[#131722] border border-slate-600 rounded px-2.5 py-1 text-slate-100"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>
          )}

          {tab === 'coordinates' && (
            <div className="space-y-3">
              {draft.points.map((pt, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <span className="col-span-3 text-slate-400 font-mono">
                    #{idx + 1} (Price / Ts)
                  </span>
                  <input
                    type="number"
                    step={Math.pow(10, -decimals)}
                    value={pt.price}
                    onChange={(e) => {
                      const next = [...draft.points];
                      next[idx] = { ...next[idx], price: Number(e.target.value) };
                      setDraft({ ...draft, points: next });
                    }}
                    className="col-span-5 bg-[#131722] border border-slate-600 rounded px-2 py-1.5 font-mono text-slate-100"
                  />
                  <input
                    type="number"
                    value={pt.time}
                    onChange={(e) => {
                      const next = [...draft.points];
                      next[idx] = { ...next[idx], time: Number(e.target.value) };
                      setDraft({ ...draft, points: next });
                    }}
                    className="col-span-4 bg-[#131722] border border-slate-600 rounded px-2 py-1.5 font-mono text-slate-300"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'visibility' && (
            <div className="space-y-2.5">
              {(
                [
                  ['seconds', 'Seconds (1s – 30s)'],
                  ['minutes', 'Minutes (1m – 45m)'],
                  ['hours', 'Hours (1h – 4h)'],
                  ['days', 'Days (1D)'],
                  ['weeks', 'Weeks (1W)'],
                  ['months', 'Months (1M)'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between py-1 cursor-pointer">
                  <span className="text-slate-200">{label}</span>
                  <input
                    type="checkbox"
                    checked={vis[key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        visibility: { ...vis, [key]: e.target.checked },
                      })
                    }
                    className="accent-[#2962FF]"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Footer matching TradingView */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-700/80 bg-[#181C27]">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#2A2E39] hover:bg-slate-700 text-slate-200 rounded"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Template
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs bg-[#2A2E39] hover:bg-slate-700 text-slate-200 rounded"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="px-4 py-1.5 text-xs font-semibold bg-white hover:bg-slate-200 text-slate-950 rounded"
            >
              Ok
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
