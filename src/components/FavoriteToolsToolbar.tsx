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
      className="flex items-center gap-0.5 bg-[#131722] border border-slate-700/90 rounded-md px-1.5 py-1 shadow-xl select-none"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0 mr-0.5" />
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
            className={`w-7 h-7 rounded flex items-center justify-center transition-colors shrink-0 ${
              active
                ? 'bg-[#2962FF]/25 text-[#60A5FA] border border-[#2962FF]/60'
                : 'text-slate-300 hover:text-white hover:bg-[#2A2E39]'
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
        className="w-5 h-7 ml-0.5 rounded flex items-center justify-center text-slate-500 hover:text-slate-200 hover:bg-[#2A2E39]"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}
