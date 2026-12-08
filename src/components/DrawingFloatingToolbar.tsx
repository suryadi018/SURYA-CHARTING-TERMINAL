import React, { useState } from 'react';
import {
  Copy,
  GripVertical,
  Lock,
  PaintBucket,
  Settings,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { TRADINGVIEW_COLOR_PALETTE, getToolDisplayName } from '../lib/drawingUtils';
import type { DrawingObject } from '../types/terminal';

interface DrawingFloatingToolbarProps {
  drawing: DrawingObject;
  onUpdate: (patch: Partial<DrawingObject>) => void;
  onOpenSettings: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function DrawingFloatingToolbar({
  drawing,
  onUpdate,
  onOpenSettings,
  onDuplicate,
  onDelete,
}: DrawingFloatingToolbarProps) {
  const [paletteMode, setPaletteMode] = useState<'stroke' | 'fill' | null>(null);
  const strokeWidth = drawing.strokeWidth || 2;
  const lineStyle = drawing.lineStyle || 'solid';
  const supportsFill =
    drawing.type === 'rectangle' ||
    drawing.type === 'circle' ||
    drawing.type === 'ellipse' ||
    drawing.type === 'triangle' ||
    drawing.type === 'parallel_channel' ||
    drawing.type === 'fibonacci';

  return (
    <div
      role="toolbar"
      aria-label="Selected drawing quick toolbar"
      className="absolute top-12 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 bg-[#1E222D] border border-slate-700/90 rounded-md px-2 py-1 shadow-2xl text-xs select-none"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      <span className="text-[11px] font-medium text-slate-300 pr-1.5 border-r border-slate-700 hidden md:inline whitespace-nowrap">
        {getToolDisplayName(drawing.type)}
      </span>

      {/* Stroke Color Swatch + 10x6 TradingView Palette */}
      <div className="relative">
        <button
          type="button"
          title="Line / Tool Color"
          aria-label="Drawing stroke color"
          onClick={() => setPaletteMode((m) => (m === 'stroke' ? null : 'stroke'))}
          className="w-7 h-6 rounded hover:bg-[#2A2E39] flex items-center justify-center"
        >
          <span
            className="w-4 h-4 rounded-xs border border-slate-400"
            style={{ backgroundColor: drawing.color }}
          />
        </button>

        {paletteMode === 'stroke' && (
          <div className="absolute left-0 top-8 z-50 w-56 bg-[#1E222D] border border-slate-700 rounded-md p-2.5 shadow-2xl space-y-2">
            <div className="grid grid-cols-10 gap-1">
              {TRADINGVIEW_COLOR_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    onUpdate({ color: hex });
                    setPaletteMode(null);
                  }}
                  className={`w-4 h-4 rounded-xs border ${
                    drawing.color.toUpperCase() === hex ? 'border-white scale-110' : 'border-slate-700'
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-slate-700/70">
              <span className="text-[11px] text-slate-400">Custom</span>
              <input
                type="color"
                value={drawing.color}
                onChange={(e) => onUpdate({ color: e.target.value })}
                className="w-7 h-5 bg-transparent border-0 cursor-pointer"
              />
            </div>
          </div>
        )}
      </div>

      {/* Fill Color (for shapes & channels) */}
      {supportsFill && (
        <div className="relative">
          <button
            type="button"
            title="Background / Fill Color"
            aria-label="Drawing fill color"
            onClick={() => setPaletteMode((m) => (m === 'fill' ? null : 'fill'))}
            className="w-7 h-6 rounded hover:bg-[#2A2E39] flex items-center justify-center text-slate-200"
          >
            <PaintBucket className="w-3.5 h-3.5" style={{ color: drawing.fillColor || drawing.color }} />
          </button>

          {paletteMode === 'fill' && (
            <div className="absolute left-0 top-8 z-50 w-56 bg-[#1E222D] border border-slate-700 rounded-md p-2.5 shadow-2xl space-y-2">
              <div className="grid grid-cols-10 gap-1">
                {TRADINGVIEW_COLOR_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      onUpdate({ fillColor: hex });
                      setPaletteMode(null);
                    }}
                    className="w-4 h-4 rounded-xs border border-slate-700"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
              <label className="block text-[11px] text-slate-300 pt-1 border-t border-slate-700/70">
                Opacity: {Math.round((drawing.fillOpacity ?? 0.2) * 100)}%
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.05}
                  value={drawing.fillOpacity ?? 0.2}
                  onChange={(e) => onUpdate({ fillOpacity: Number(e.target.value) })}
                  className="w-full accent-[#2962FF] mt-1"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* Line Thickness */}
      <select
        aria-label="Drawing line thickness"
        value={strokeWidth}
        onChange={(e) => onUpdate({ strokeWidth: Number(e.target.value) as 1 | 2 | 3 | 4 })}
        className="bg-[#2A2E39] border border-slate-700 text-slate-200 text-[11px] rounded px-1.5 py-0.5 focus:outline-none"
      >
        <option value={1}>1px</option>
        <option value={2}>2px</option>
        <option value={3}>3px</option>
        <option value={4}>4px</option>
      </select>

      {/* Line Style */}
      <select
        aria-label="Drawing line style"
        value={lineStyle}
        onChange={(e) => onUpdate({ lineStyle: e.target.value as 'solid' | 'dashed' | 'dotted' })}
        className="bg-[#2A2E39] border border-slate-700 text-slate-200 text-[11px] rounded px-1.5 py-0.5 focus:outline-none"
      >
        <option value="solid">Solid</option>
        <option value="dashed">Dashed</option>
        <option value="dotted">Dotted</option>
      </select>

      <div className="w-px h-4 bg-slate-700 mx-0.5" />

      {/* Settings Dialog (exact TradingView Style/Text/Coordinates/Visibility modal) */}
      <button
        type="button"
        title="Settings..."
        aria-label="Open drawing settings"
        onClick={onOpenSettings}
        className="p-1.5 rounded hover:bg-[#2A2E39] text-slate-300 hover:text-white"
      >
        <Settings className="w-3.5 h-3.5" />
      </button>

      {/* Quick Text Edit */}
      <button
        type="button"
        title="Edit Text"
        aria-label="Edit drawing text"
        onClick={onOpenSettings}
        className="p-1.5 rounded hover:bg-[#2A2E39] text-slate-300 hover:text-white"
      >
        <Type className="w-3.5 h-3.5" />
      </button>

      {/* Lock Toggle */}
      <button
        type="button"
        title={drawing.locked ? 'Unlock' : 'Lock'}
        aria-label={drawing.locked ? 'Unlock drawing' : 'Lock drawing'}
        onClick={() => onUpdate({ locked: !drawing.locked })}
        className={`p-1.5 rounded hover:bg-[#2A2E39] ${
          drawing.locked ? 'text-amber-400' : 'text-slate-300 hover:text-white'
        }`}
      >
        {drawing.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
      </button>

      {/* Clone */}
      <button
        type="button"
        title="Clone"
        aria-label="Clone drawing"
        onClick={onDuplicate}
        className="p-1.5 rounded hover:bg-[#2A2E39] text-slate-300 hover:text-white"
      >
        <Copy className="w-3.5 h-3.5" />
      </button>

      {/* Delete */}
      <button
        type="button"
        title="Remove (Del)"
        aria-label="Delete selected drawing"
        onClick={onDelete}
        className="p-1.5 rounded hover:bg-rose-950/60 text-slate-300 hover:text-rose-400"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
