import React from 'react';
import { GripVertical, X } from 'lucide-react';
import { getToolDisplayName } from '../lib/drawingUtils';
import { getToolIcon } from './TradingViewDrawingRail';
import type { DrawingToolType } from '../types/terminal';

interface FavoriteToolsToolbarProps {
  favoriteTools: DrawingToolType[];
  activeTool: DrawingToolType;
  onSelectTool: (tool: DrawingToolType) => void;
  onHide: () => void;
}

export function FavoriteToolsToolbar({
  favoriteTools,
  activeTool,
  onSelectTool,
  onHide,
}: FavoriteToolsToolbarProps) {
  if (favoriteTools.length === 0) return null;

  return (
    <div
      role="toolbar"
      aria-label="Favorite drawing tools"
      className="flex items-center gap-1 bg-[#131722]/95 border border-slate-600/90 rounded-lg px-2 py-1.5 shadow-xl select-none"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <GripVertical className="w-4 h-4 text-slate-500 shrink-0 mr-0.5" />
      {favoriteTools.map((tool) => {
        const active = activeTool === tool;
        const label = getToolDisplayName(tool);
        return (
          <button
            key={tool}
            type="button"
            title={label}
            aria-label={`Favorite tool: ${label}`}
            onClick={() => onSelectTool(tool)}
            className={`w-9 h-8 rounded flex items-center justify-center transition-colors shrink-0 ${
              active
                ? 'bg-[#2962FF]/25 text-[#60A5FA] border border-[#2962FF]/60'
                : 'text-slate-200 hover:text-white hover:bg-[#2A2E39]'
            }`}
          >
            {getToolIcon(tool)}
          </button>
        );
      })}
      <button
        type="button"
        title="Hide Favorites Toolbar"
        aria-label="Hide favorite drawing tools toolbar"
        onClick={onHide}
        className="w-7 h-8 ml-0.5 rounded flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-[#2A2E39]"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
