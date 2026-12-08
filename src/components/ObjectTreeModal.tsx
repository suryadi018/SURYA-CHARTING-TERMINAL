import React, { useEffect } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Settings2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { getToolDisplayName } from '../lib/drawingUtils';
import { getToolIcon } from './TradingViewDrawingRail';
import type { DrawingObject, IndicatorConfig } from '../types/terminal';

interface ObjectTreeModalProps {
  open: boolean;
  symbol: string;
  indicators: IndicatorConfig[];
  drawings: DrawingObject[];
  selectedDrawingId: string | null;
  onClose: () => void;
  onSelectDrawing: (id: string) => void;
  onEditDrawing: (drawing: DrawingObject) => void;
  onToggleDrawingVisibility: (drawing: DrawingObject) => void;
  onToggleDrawingLock: (drawing: DrawingObject) => void;
  onReorderDrawing: (drawingId: string, dir: 'front' | 'back') => void;
  onDeleteDrawing: (drawingId: string) => void;
  onEditIndicator: (ind: IndicatorConfig) => void;
  onToggleIndicatorVisibility: (instanceId: string) => void;
  onRemoveIndicator: (instanceId: string) => void;
}

export function ObjectTreeModal({
  open,
  symbol,
  indicators,
  drawings,
  selectedDrawingId,
  onClose,
  onSelectDrawing,
  onEditDrawing,
  onToggleDrawingVisibility,
  onToggleDrawingLock,
  onReorderDrawing,
  onDeleteDrawing,
  onEditIndicator,
  onToggleIndicatorVisibility,
  onRemoveIndicator,
}: ObjectTreeModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Object Tree"
      className="fixed right-4 top-20 z-50 w-80 max-h-[75vh] flex flex-col bg-[#1E222D] border border-slate-700 rounded-lg shadow-2xl overflow-hidden text-slate-200"
    >
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-700/80 bg-[#181C27]">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <Layers className="w-4 h-4 text-[#2962FF]" />
          <span>Object Tree · {symbol}</span>
        </div>
        <button
          type="button"
          aria-label="Close Object Tree"
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="overflow-y-auto divide-y divide-slate-800/80 text-xs">
        {/* Indicators Section */}
        <div className="p-2 space-y-1">
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Indicators ({indicators.length})
          </div>
          {indicators.length === 0 ? (
            <div className="px-2 py-2 text-[11px] text-slate-500">No active indicators.</div>
          ) : (
            indicators.map((ind) => (
              <div
                key={ind.instanceId}
                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-[#2A2E39]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: ind.color }} />
                  <span className={`truncate ${ind.visible ? 'text-slate-100' : 'text-slate-500 line-through'}`}>
                    {ind.id} ({Object.values(ind.params).join(', ')})
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Tree toggle ${ind.name}`}
                    onClick={() => onToggleIndicatorVisibility(ind.instanceId)}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    {ind.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label={`Tree edit ${ind.name}`}
                    onClick={() => onEditIndicator(ind)}
                    className="p-1 text-slate-400 hover:text-amber-300"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Tree delete ${ind.name}`}
                    onClick={() => onRemoveIndicator(ind.instanceId)}
                    className="p-1 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Drawings Section */}
        <div className="p-2 space-y-1">
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Drawings ({drawings.length})
          </div>
          {drawings.length === 0 ? (
            <div className="px-2 py-2 text-[11px] text-slate-500">
              No drawings placed on {symbol}.
            </div>
          ) : (
            [...drawings].reverse().map((d) => {
              const selected = d.id === selectedDrawingId;
              const hidden = d.visible === false;
              return (
                <div
                  key={d.id}
                  className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded transition-colors ${
                    selected ? 'bg-[#2962FF]/20 border border-[#2962FF]/50' : 'hover:bg-[#2A2E39]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDrawing(d.id)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <span className="shrink-0 text-slate-300">{getToolIcon(d.type)}</span>
                    <span className={`truncate ${hidden ? 'text-slate-500 line-through' : 'text-slate-100'}`}>
                      {d.text || getToolDisplayName(d.type)}
                    </span>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      title="Bring to Front"
                      aria-label={`Bring ${getToolDisplayName(d.type)} to front`}
                      onClick={() => onReorderDrawing(d.id, 'front')}
                      className="p-1 text-slate-400 hover:text-white"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Send to Back"
                      aria-label={`Send ${getToolDisplayName(d.type)} to back`}
                      onClick={() => onReorderDrawing(d.id, 'back')}
                      className="p-1 text-slate-400 hover:text-white"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={d.locked ? 'Unlock' : 'Lock'}
                      aria-label={`Toggle lock ${getToolDisplayName(d.type)}`}
                      onClick={() => onToggleDrawingLock(d)}
                      className={`p-1 ${d.locked ? 'text-amber-400' : 'text-slate-400 hover:text-white'}`}
                    >
                      {d.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      title={hidden ? 'Show' : 'Hide'}
                      aria-label={`Toggle hide ${getToolDisplayName(d.type)}`}
                      onClick={() => onToggleDrawingVisibility(d)}
                      className="p-1 text-slate-400 hover:text-white"
                    >
                      {hidden ? <EyeOff className="w-3 h-3 text-amber-400" /> : <Eye className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      title="Settings"
                      aria-label={`Edit ${getToolDisplayName(d.type)} settings`}
                      onClick={() => onEditDrawing(d)}
                      className="p-1 text-slate-400 hover:text-cyan-300"
                    >
                      <Settings2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Remove"
                      aria-label={`Delete ${getToolDisplayName(d.type)}`}
                      onClick={() => onDeleteDrawing(d.id)}
                      className="p-1 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
