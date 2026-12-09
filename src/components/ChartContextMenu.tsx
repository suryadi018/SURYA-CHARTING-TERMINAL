import React, { useEffect } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Bell,
  Copy,
  EyeOff,
  Layers,
  Lock,
  Palette,
  RotateCcw,
  Settings,
  Trash2,
  TrendingDown,
  TrendingUp,
  Unlock,
} from 'lucide-react';
import { getToolDisplayName } from '../lib/drawingUtils';
import type { DrawingObject } from '../types/terminal';

interface ChartContextMenuProps {
  x: number;
  y: number;
  symbol: string;
  priceAtCursor: number;
  decimals: number;
  drawing: DrawingObject | null;
  onClose: () => void;
  onOpenDrawingSettings: (drawing: DrawingObject) => void;
  onDuplicateDrawing: (drawing: DrawingObject) => void;
  onBringToFront: (drawingId: string) => void;
  onSendToBack: (drawingId: string) => void;
  onToggleLockDrawing: (drawing: DrawingObject) => void;
  onHideDrawing: (drawing: DrawingObject) => void;
  onDeleteDrawing: (drawingId: string) => void;
  onResetChartView: () => void;
  onAddAlertAtPrice: (price: number) => void;
  onOpenObjectTree: () => void;
  onOpenChartColors?: () => void;
  onOpenOrderAtPrice?: (side: 'LONG' | 'SHORT', price: number) => void;
  onRemoveAllDrawings: () => void;
}

export function ChartContextMenu({
  x,
  y,
  symbol,
  priceAtCursor,
  decimals,
  drawing,
  onClose,
  onOpenDrawingSettings,
  onDuplicateDrawing,
  onBringToFront,
  onSendToBack,
  onToggleLockDrawing,
  onHideDrawing,
  onDeleteDrawing,
  onResetChartView,
  onAddAlertAtPrice,
  onOpenObjectTree,
  onOpenChartColors,
  onOpenOrderAtPrice,
  onRemoveAllDrawings,
}: ChartContextMenuProps) {
  useEffect(() => {
    const close = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const itemCls =
    'w-full flex items-center justify-between gap-4 px-3 py-1.5 text-xs text-slate-200 hover:bg-[#2A2E39] text-left transition-colors';

  return (
    <div
      role="menu"
      aria-label={drawing ? 'Drawing context menu' : 'Chart context menu'}
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: `${x}px`, top: `${y}px` }}
      className="fixed z-50 w-60 bg-[#1E222D] border border-slate-700/90 rounded-md shadow-2xl py-1.5 select-none"
    >
      {drawing ? (
        <>
          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-700/70 mb-1">
            {getToolDisplayName(drawing.type)}
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onOpenDrawingSettings(drawing);
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <Settings className="w-3.5 h-3.5 text-slate-400" />
              Settings...
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDuplicateDrawing(drawing);
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              Clone
            </span>
            <span className="text-[10px] font-mono text-slate-400">Ctrl+Drag</span>
          </button>
          <div className="h-px bg-slate-700/70 my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onBringToFront(drawing.id);
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <ArrowUpToLine className="w-3.5 h-3.5 text-slate-400" />
              Bring to Front
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSendToBack(drawing.id);
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <ArrowDownToLine className="w-3.5 h-3.5 text-slate-400" />
              Send to Back
            </span>
          </button>
          <div className="h-px bg-slate-700/70 my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onToggleLockDrawing(drawing);
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              {drawing.locked ? (
                <Unlock className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-400" />
              )}
              {drawing.locked ? 'Unlock' : 'Lock'}
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onHideDrawing(drawing);
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <EyeOff className="w-3.5 h-3.5 text-slate-400" />
              Hide
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteDrawing(drawing.id);
              onClose();
            }}
            className="w-full flex items-center justify-between gap-4 px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-950/40 text-left transition-colors"
          >
            <span className="flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </span>
            <span className="text-[10px] font-mono text-rose-400/70">Del</span>
          </button>
        </>
      ) : (
        <>
          {onOpenOrderAtPrice && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenOrderAtPrice('LONG', priceAtCursor);
                  onClose();
                }}
                className={itemCls}
              >
                <span className="flex items-center gap-2 truncate text-emerald-300">
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Open BUY (LONG) @ {priceAtCursor.toFixed(decimals)}
                  </span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenOrderAtPrice('SHORT', priceAtCursor);
                  onClose();
                }}
                className={itemCls}
              >
                <span className="flex items-center gap-2 truncate text-rose-300">
                  <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Open SELL (SHORT) @ {priceAtCursor.toFixed(decimals)}
                  </span>
                </span>
              </button>
              <div className="h-px bg-slate-700/70 my-1" />
            </>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onResetChartView();
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              Reset Chart View
            </span>
            <span className="text-[10px] font-mono text-slate-400">Alt+R</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onAddAlertAtPrice(priceAtCursor);
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2 truncate">
              <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">
                Add Alert on {symbol} @ {priceAtCursor.toFixed(decimals)}
              </span>
            </span>
            <span className="text-[10px] font-mono text-slate-400 shrink-0">Alt+A</span>
          </button>
          <div className="h-px bg-slate-700/70 my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onOpenObjectTree();
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              Object Tree...
            </span>
          </button>
          {onOpenChartColors && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onOpenChartColors();
                onClose();
              }}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <Palette className="w-3.5 h-3.5 text-slate-400" />
                Settings / Colors...
              </span>
            </button>
          )}
          <div className="h-px bg-slate-700/70 my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onRemoveAllDrawings();
              onClose();
            }}
            className="w-full flex items-center justify-between gap-4 px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-950/40 text-left transition-colors"
          >
            <span className="flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />
              Remove Drawings
            </span>
          </button>
        </>
      )}
    </div>
  );
}
