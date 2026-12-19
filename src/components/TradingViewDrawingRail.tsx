import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  ArrowUpRight,
  Brush,
  ChevronRight,
  Circle,
  Crosshair,
  Eraser,
  Eye,
  EyeOff,
  GitFork,
  Highlighter,
  Lock,
  Magnet,
  Maximize,
  MessageSquare,
  Minus,
  MousePointer,
  MoveHorizontal,
  MoveVertical,
  PenTool,
  Plus,
  Ruler,
  Shapes,
  SlidersHorizontal,
  Smile,
  Square,
  Star,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Triangle,
  Type,
  Unlock,
  Waves,
  ZoomIn,
} from 'lucide-react';
import type { DrawingToolType, MagnetMode } from '../types/terminal';

interface SubToolItem {
  id: DrawingToolType;
  label: string;
  shortcut?: string;
  icon: React.ReactNode;
}

interface ToolGroup {
  groupId: string;
  label: string;
  items: SubToolItem[];
}

const TOOL_GROUPS: ToolGroup[] = [
  {
    groupId: 'cursors',
    label: 'Cursors',
    items: [
      { id: 'cursor', label: 'Cross', icon: <Crosshair className="w-4 h-4" /> },
      { id: 'dot', label: 'Dot', icon: <Circle className="w-3.5 h-3.5" /> },
      { id: 'arrow_cursor', label: 'Arrow', icon: <MousePointer className="w-4 h-4" /> },
      { id: 'h_cursor', label: 'Horizontal cursor', icon: <MoveHorizontal className="w-4 h-4" /> },
      { id: 'v_cursor', label: 'Vertical cursor', icon: <MoveVertical className="w-4 h-4" /> },
      { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" /> },
    ],
  },
  {
    groupId: 'trendlines',
    label: 'Trend Line Tools',
    items: [
      { id: 'trendline', label: 'Trend Line', shortcut: 'Alt + T', icon: <TrendingUp className="w-4 h-4" /> },
      { id: 'ray', label: 'Ray', icon: <ArrowUpRight className="w-4 h-4" /> },
      { id: 'info_line', label: 'Info Line', icon: <Activity className="w-4 h-4" /> },
      { id: 'extended_line', label: 'Extended Line', icon: <Maximize className="w-4 h-4" /> },
      { id: 'trend_angle', label: 'Trend Angle', icon: <TrendingUp className="w-4 h-4" /> },
      { id: 'horizontal', label: 'Horizontal Line', shortcut: 'Alt + H', icon: <Minus className="w-4 h-4" /> },
      { id: 'horizontal_ray', label: 'Horizontal Ray', shortcut: 'Alt + J', icon: <MoveHorizontal className="w-4 h-4" /> },
      { id: 'vertical', label: 'Vertical Line', shortcut: 'Alt + V', icon: <MoveVertical className="w-4 h-4" /> },
      { id: 'cross_line', label: 'Cross Line', shortcut: 'Alt + C', icon: <Plus className="w-4 h-4" /> },
      { id: 'parallel_channel', label: 'Parallel Channel', icon: <SlidersHorizontal className="w-4 h-4" /> },
    ],
  },
  {
    groupId: 'fibonacci',
    label: 'Gann and Fibonacci Tools',
    items: [
      { id: 'fibonacci', label: 'Fib Retracement', shortcut: 'Alt + F', icon: <SlidersHorizontal className="w-4 h-4" /> },
      { id: 'fib_extension', label: 'Trend-Based Fib Extension', icon: <TrendingUp className="w-4 h-4" /> },
      { id: 'fib_timezone', label: 'Fib Time Zone', icon: <MoveVertical className="w-4 h-4" /> },
      { id: 'pitchfork', label: 'Pitchfork', icon: <GitFork className="w-4 h-4" /> },
    ],
  },
  {
    groupId: 'patterns',
    label: 'Patterns',
    items: [
      { id: 'xabcd', label: 'XABCD Pattern', icon: <Shapes className="w-4 h-4" /> },
      { id: 'elliott_impulse', label: 'Elliott Impulse Wave (12345)', icon: <Waves className="w-4 h-4" /> },
      { id: 'elliott_abc', label: 'Elliott Correction Wave (ABC)', icon: <Waves className="w-4 h-4" /> },
      { id: 'head_shoulders', label: 'Head and Shoulders', icon: <Activity className="w-4 h-4" /> },
    ],
  },
  {
    groupId: 'forecasting',
    label: 'Prediction and Measurement',
    items: [
      { id: 'long_position', label: 'Long Position', icon: <TrendingUp className="w-4 h-4 text-emerald-400" /> },
      { id: 'short_position', label: 'Short Position', icon: <TrendingDown className="w-4 h-4 text-rose-400" /> },
      { id: 'price_range', label: 'Price Range', icon: <MoveVertical className="w-4 h-4" /> },
      { id: 'date_range', label: 'Date Range', icon: <MoveHorizontal className="w-4 h-4" /> },
      { id: 'date_price_range', label: 'Date and Price Range', icon: <Maximize className="w-4 h-4" /> },
    ],
  },
  {
    groupId: 'shapes',
    label: 'Geometric Shapes & Brushes',
    items: [
      { id: 'brush', label: 'Brush', icon: <Brush className="w-4 h-4" /> },
      { id: 'highlighter', label: 'Highlighter', icon: <Highlighter className="w-4 h-4" /> },
      { id: 'rectangle', label: 'Rectangle', icon: <Square className="w-4 h-4" /> },
      { id: 'circle', label: 'Circle', icon: <Circle className="w-4 h-4" /> },
      { id: 'ellipse', label: 'Ellipse', icon: <Circle className="w-4 h-4" /> },
      { id: 'triangle', label: 'Triangle', icon: <Triangle className="w-4 h-4" /> },
      { id: 'arrow', label: 'Arrow', icon: <ArrowUpRight className="w-4 h-4" /> },
      { id: 'path', label: 'Path', icon: <PenTool className="w-4 h-4" /> },
    ],
  },
  {
    groupId: 'annotations',
    label: 'Annotation Tools',
    items: [
      { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
      { id: 'callout', label: 'Callout', icon: <MessageSquare className="w-4 h-4" /> },
      { id: 'price_label', label: 'Price Label', icon: <Tag className="w-4 h-4" /> },
      { id: 'emoji', label: 'Sticker / Emoji', icon: <Smile className="w-4 h-4" /> },
    ],
  },
];

export function getToolIcon(tool: DrawingToolType): React.ReactNode {
  if (tool === 'measure') return <Ruler className="w-4 h-4" />;
  for (const grp of TOOL_GROUPS) {
    const found = grp.items.find((i) => i.id === tool);
    if (found) return found.icon;
  }
  return <TrendingUp className="w-4 h-4" />;
}

interface TradingViewDrawingRailProps {
  activeTool: DrawingToolType;
  onSelectTool: (tool: DrawingToolType) => void;
  onZoomIn: () => void;
  magnetMode: MagnetMode;
  onCycleMagnet: () => void;
  stayInDrawingMode: boolean;
  onToggleStayInDrawingMode: () => void;
  drawingsLocked: boolean;
  onToggleLockDrawings: () => void;
  drawingsHidden: boolean;
  onToggleHideDrawings: () => void;
  favoriteTools: DrawingToolType[];
  onToggleFavorite: (tool: DrawingToolType) => void;
  showFavoritesBar: boolean;
  onToggleShowFavoritesBar: () => void;
  onClearDrawings: () => void;
  edgeToEdge?: boolean;
  compact?: boolean;
}

export function TradingViewDrawingRail({
  activeTool,
  onSelectTool,
  onZoomIn,
  magnetMode,
  onCycleMagnet,
  stayInDrawingMode,
  onToggleStayInDrawingMode,
  drawingsLocked,
  onToggleLockDrawings,
  drawingsHidden,
  onToggleHideDrawings,
  favoriteTools,
  onToggleFavorite,
  showFavoritesBar,
  onToggleShowFavoritesBar,
  onClearDrawings,
  edgeToEdge = false,
  compact = false,
}: TradingViewDrawingRailProps) {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);
  const [lastSelectedPerGroup, setLastSelectedPerGroup] = useState<Record<string, DrawingToolType>>({
    cursors: 'cursor',
    trendlines: 'trendline',
    fibonacci: 'fibonacci',
    patterns: 'xabcd',
    forecasting: 'long_position',
    shapes: 'rectangle',
    annotations: 'text',
  });
  const railRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const openSubmenuForElement = useCallback((groupId: string, anchorEl: HTMLElement | null) => {
    if (!anchorEl) {
      setOpenGroup(null);
      setPopoverPos(null);
      return;
    }
    const rect = anchorEl.getBoundingClientRect();
    const estimatedMenuHeight = 360;
    const clampedLeft = Math.min(rect.right + 6, Math.max(8, window.innerWidth - 312));
    const clampedTop = Math.max(
      8,
      Math.min(rect.top, Math.max(8, window.innerHeight - Math.min(estimatedMenuHeight, window.innerHeight * 0.78) - 8))
    );
    setPopoverPos({ top: clampedTop, left: clampedLeft });
    setOpenGroup(groupId);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (railRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpenGroup(null);
      setPopoverPos(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenGroup(null);
        setPopoverPos(null);
      }
    };
    const handleViewportChange = () => {
      setOpenGroup(null);
      setPopoverPos(null);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleViewportChange);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, []);

  // Sync activeTool to its parent group icon
  useEffect(() => {
    for (const grp of TOOL_GROUPS) {
      if (grp.items.some((i) => i.id === activeTool)) {
        setLastSelectedPerGroup((prev) => ({ ...prev, [grp.groupId]: activeTool }));
        break;
      }
    }
  }, [activeTool]);

  const handleGroupClick = (grp: ToolGroup, anchorEl: HTMLElement | null) => {
    const remembered = lastSelectedPerGroup[grp.groupId] || grp.items[0].id;
    const isGroupCurrentlyActive = grp.items.some((i) => i.id === activeTool);
    if (isGroupCurrentlyActive) {
      if (openGroup === grp.groupId) {
        setOpenGroup(null);
        setPopoverPos(null);
      } else {
        openSubmenuForElement(grp.groupId, anchorEl);
      }
    } else {
      onSelectTool(remembered);
      openSubmenuForElement(grp.groupId, anchorEl);
    }
  };

  const activeOpenGroup = openGroup ? TOOL_GROUPS.find((g) => g.groupId === openGroup) || null : null;

  const railBtnClass = compact ? 'w-9 h-9' : 'w-10 h-9 sm:w-11 sm:h-10';
  const utilityBtnClass = compact ? 'w-9 h-9' : 'w-10 h-9 sm:w-11 sm:h-10';

  return (
    <aside
      ref={railRef}
      aria-label="TradingView drawing tools"
      className={`relative z-50 flex flex-col items-center bg-[#0A0D14] shrink-0 select-none overflow-y-auto no-scrollbar max-h-full ${
        compact ? 'gap-0.5 py-1.5 px-1' : 'gap-1 py-2 px-1.5'
      } ${
        edgeToEdge
          ? 'h-full border-r border-slate-800/80 rounded-none justify-start'
          : 'border border-slate-800/90 rounded-lg'
      }`}
    >
      {TOOL_GROUPS.map((grp, idx) => {
        const currentToolId = lastSelectedPerGroup[grp.groupId] || grp.items[0].id;
        const currentItem = grp.items.find((i) => i.id === currentToolId) || grp.items[0];
        const isActive = grp.items.some((i) => i.id === activeTool);
        const isOpen = openGroup === grp.groupId;

        return (
          <React.Fragment key={grp.groupId}>
            <div className="relative group/rail flex items-center">
              <button
                type="button"
                aria-label={currentItem.label}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                title={`${currentItem.label} (klik untuk memilih ${grp.label})`}
                onClick={(e) => handleGroupClick(grp, e.currentTarget.parentElement)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openSubmenuForElement(grp.groupId, e.currentTarget.parentElement);
                }}
                className={`${railBtnClass} rounded flex items-center justify-center transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#2962FF]/20 text-[#2962FF] border border-[#2962FF]/50'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
                }`}
              >
                {currentItem.icon}
              </button>

              {/* TradingView Submenu Flyout Arrow (kept inside rail bounds so never clipped) */}
              <button
                type="button"
                aria-label={`Open ${grp.label} menu`}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  if (openGroup === grp.groupId) {
                    setOpenGroup(null);
                    setPopoverPos(null);
                  } else {
                    openSubmenuForElement(grp.groupId, e.currentTarget.parentElement);
                  }
                }}
                className={`absolute right-0 bottom-0 z-10 w-4 h-4 rounded-tl rounded-br flex items-center justify-center transition-colors cursor-pointer ${
                  isOpen
                    ? 'bg-[#2962FF] text-white'
                    : 'bg-[#0A0D14]/85 text-slate-400 hover:text-white hover:bg-slate-700'
                }`}
              >
                <ChevronRight className="w-2.5 h-2.5" />
              </button>
            </div>
            {(idx === 0 || idx === 4 || idx === 6) && (
              <div className={`w-5 h-px bg-slate-800 ${compact ? 'my-0.5' : 'my-1'}`} />
            )}
          </React.Fragment>
        );
      })}

      {/* Portaled TradingView Popover Drawer (never clipped by overflow-y-auto or parent overflow-hidden) */}
      {activeOpenGroup &&
        popoverPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="menu"
            aria-label={activeOpenGroup.label}
            style={{ top: `${popoverPos.top}px`, left: `${popoverPos.left}px` }}
            className="fixed z-[120] w-72 sm:w-76 max-w-[calc(100vw-56px)] bg-[#1E222D] border border-slate-700/90 rounded-md shadow-2xl py-2"
          >
            <div className="px-3.5 py-1.5 text-[11px] uppercase tracking-wider font-semibold text-slate-400 border-b border-slate-700/60 mb-1">
              {activeOpenGroup.label}
            </div>
            <div className="max-h-[70vh] overflow-y-auto">
              {activeOpenGroup.items.map((item) => {
                const selected = activeTool === item.id;
                const isFav = favoriteTools.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between pr-2 transition-colors ${
                      selected ? 'bg-[#2962FF]/20' : 'hover:bg-[#2A2E39]'
                    }`}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setLastSelectedPerGroup((prev) => ({ ...prev, [activeOpenGroup.groupId]: item.id }));
                        onSelectTool(item.id);
                        setOpenGroup(null);
                        setPopoverPos(null);
                      }}
                      className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-3.5 py-2 text-xs sm:text-[13px] text-left cursor-pointer ${
                        selected ? 'text-[#60A5FA] font-semibold' : 'text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="shrink-0 text-slate-300">{item.icon}</span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.shortcut && (
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {item.shortcut}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      title={isFav ? `Remove ${item.label} from Favorites` : `Add ${item.label} to Favorites`}
                      aria-label={`${isFav ? 'Unstar' : 'Star'} ${item.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      className={`p-1 rounded transition-colors shrink-0 cursor-pointer ${
                        isFav ? 'text-amber-400' : 'text-slate-600 hover:text-amber-300'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>,
          document.body
        )}

      {/* Measure & Zoom */}
      <button
        type="button"
        title="Measure (Ruler)"
        aria-label="Measure"
        onClick={() => {
          setOpenGroup(null);
          onSelectTool('measure');
        }}
        className={`${utilityBtnClass} rounded flex items-center justify-center transition-colors ${
          activeTool === 'measure'
            ? 'bg-[#2962FF]/20 text-[#2962FF] border border-[#2962FF]/50'
            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
        }`}
      >
        <Ruler className="w-4 h-4" />
      </button>

      <button
        type="button"
        title="Zoom In"
        aria-label="Zoom in chart from toolbar"
        onClick={onZoomIn}
        className={`${utilityBtnClass} rounded flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors`}
      >
        <ZoomIn className="w-4 h-4" />
      </button>

      <div className={`w-5 h-px bg-slate-800 ${compact ? 'my-0.5' : 'my-1'}`} />

      {/* Weak / Strong Magnet Mode (Hold Ctrl for temporary toggle) */}
      <button
        type="button"
        title={
          magnetMode === 'strong'
            ? 'Strong Magnet ON (Always snaps to OHLC · Click to turn Off)'
            : magnetMode === 'weak'
            ? 'Weak Magnet ON (Snaps near OHLC · Click for Strong)'
            : 'Magnet Mode OFF (Click for Weak Magnet · Hold Ctrl to snap)'
        }
        aria-label={`Magnet mode: ${magnetMode}`}
        onClick={onCycleMagnet}
        className={`relative ${utilityBtnClass} rounded flex items-center justify-center transition-colors ${
          magnetMode === 'strong'
            ? 'bg-[#2962FF] text-white'
            : magnetMode === 'weak'
            ? 'bg-[#2962FF]/25 text-[#60A5FA] border border-[#2962FF]/60'
            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
        }`}
      >
        <Magnet className="w-4 h-4" />
        {magnetMode !== 'off' && (
          <span className="absolute right-0.5 bottom-0.5 text-[8px] font-mono font-bold leading-none">
            {magnetMode === 'strong' ? 'S' : 'W'}
          </span>
        )}
      </button>

      {/* Stay in Drawing Mode */}
      <button
        type="button"
        title={stayInDrawingMode ? 'Stay in Drawing Mode ON' : 'Stay in Drawing Mode'}
        aria-label="Toggle Stay in Drawing Mode"
        onClick={onToggleStayInDrawingMode}
        className={`${utilityBtnClass} rounded flex items-center justify-center transition-colors ${
          stayInDrawingMode
            ? 'bg-[#2962FF]/25 text-[#2962FF] border border-[#2962FF]/50'
            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
        }`}
      >
        <PenTool className="w-4 h-4" />
      </button>

      {/* Lock All Drawings */}
      <button
        type="button"
        title={drawingsLocked ? 'Unlock All Drawings' : 'Lock All Drawings'}
        aria-label="Toggle Lock All Drawings"
        onClick={onToggleLockDrawings}
        className={`${utilityBtnClass} rounded flex items-center justify-center transition-colors ${
          drawingsLocked
            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
        }`}
      >
        {drawingsLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
      </button>

      {/* Hide All Drawings */}
      <button
        type="button"
        title={drawingsHidden ? 'Show Drawings' : 'Hide All Drawings'}
        aria-label="Toggle Hide Drawings"
        onClick={onToggleHideDrawings}
        className={`${utilityBtnClass} rounded flex items-center justify-center transition-colors ${
          drawingsHidden
            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
        }`}
      >
        {drawingsHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>

      {/* Show / Hide Favorite Drawing Tools Floating Toolbar */}
      <button
        type="button"
        title={showFavoritesBar ? 'Hide Favorite Drawing Tools Toolbar' : 'Show Favorite Drawing Tools Toolbar'}
        aria-label="Toggle Favorite Drawing Tools Toolbar"
        onClick={onToggleShowFavoritesBar}
        className={`${utilityBtnClass} rounded flex items-center justify-center transition-colors ${
          showFavoritesBar
            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
        }`}
      >
        <Star className={`w-4 h-4 ${showFavoritesBar ? 'fill-amber-400' : ''}`} />
      </button>

      <div className={`w-5 h-px bg-slate-800 ${compact ? 'my-0.5' : 'my-1'}`} />

      {/* Remove Drawings */}
      <button
        type="button"
        title="Remove All Drawings for Active Symbol"
        aria-label="Clear drawings on active chart"
        onClick={onClearDrawings}
        className={`${utilityBtnClass} rounded flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition-colors`}
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </aside>
  );
}
