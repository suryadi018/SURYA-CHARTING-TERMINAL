import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FastForward,
  LayoutGrid as LayoutGridIcon,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  PenTool,
  Play,
  Plus,
  Redo2,
  Rewind,
  RotateCcw,
  Save,
  Scissors,
  Search,
  StepForward,
  Undo2,
  X,
} from 'lucide-react';
import { reorderDrawingZOrder } from '../lib/drawingUtils';
import { INDICATOR_CATALOG, createIndicatorInstance } from '../lib/indicators';
import { getInstrument, INSTRUMENTS } from '../lib/instruments';
import { buildPanesForGrid, useTerminal } from '../context/TerminalContext';
import type {
  ChartPaneState,
  DrawingObject,
  DrawingToolType,
  IndicatorConfig,
  LayoutGrid,
  MagnetMode,
  SavedChartLayout,
  Timeframe,
} from '../types/terminal';
import { ChartPane } from './ChartPane';
import { ChartColorModal } from './ChartColorModal';
import { BottomFeatureDock } from './BottomFeatureDock';
import { DrawingSettingsModal } from './DrawingSettingsModal';
import { IndicatorEditorModal } from './IndicatorEditorModal';
import { ObjectTreeModal } from './ObjectTreeModal';
import { SbtLogo } from './SbtLogo';
import { TradingViewDrawingRail } from './TradingViewDrawingRail';

interface ChartTerminalProps {
  appExpanded?: boolean;
  onSwitchFeatureFromExpand?: () => void;
}

export function ChartTerminal({ appExpanded = false, onSwitchFeatureFromExpand }: ChartTerminalProps = {}) {
  const {
    activeLayout,
    setActiveLayout,
    layouts,
    saveLayouts,
    chartAppearance,
    saveChartAppearance,
    drawings,
    saveDrawings,
    drawingPrefs,
    saveDrawingPrefs,
    activeSymbol,
    setActiveSymbol,
    logActivity,
    limits,
    alerts,
    saveAlerts,
    quotes,
    mt5Telemetry,
    pushNotification,
  } = useTerminal();

  const hasMt5Equity = mt5Telemetry.equity !== undefined && Number.isFinite(mt5Telemetry.equity);
  const liveEquityVal = hasMt5Equity ? (mt5Telemetry.equity as number) : null;
  const liveEquityFloat = mt5Telemetry.floatingProfit;
  const liveEquityCurr = mt5Telemetry.currency || '$';

  const [selectedPaneIdx, setSelectedPaneIdx] = useState(0);
  const [activeTool, setActiveTool] = useState<DrawingToolType>('cursor');
  const [fullscreen, setFullscreen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [showDrawingRail, setShowDrawingRail] = useState(true);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const gridContainerRef = useRef<HTMLDivElement>(null);
  const [gridSize, setGridSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? Math.max(360, window.innerHeight - 160) : 600,
  }));
  const enteredNativeFsRef = useRef(false);

  const enterFullscreen = (cleanZen = false) => {
    setFullscreen(true);
    setZenMode(cleanZen);
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        enteredNativeFsRef.current = true;
        void Promise.resolve(el.requestFullscreen()).catch(() => {
          enteredNativeFsRef.current = false;
        });
      }
    } catch {
      enteredNativeFsRef.current = false;
    }
  };

  const exitFullscreen = () => {
    setFullscreen(false);
    setZenMode(false);
    enteredNativeFsRef.current = false;
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        void Promise.resolve(document.exitFullscreen()).catch(() => {});
      }
    } catch {
      // Ignore if unavailable
    }
  };

  const toggleFullscreen = () => {
    if (fullscreen) exitFullscreen();
    else enterFullscreen(false);
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && enteredNativeFsRef.current) {
        enteredNativeFsRef.current = false;
        setFullscreen(false);
        setZenMode(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const {
    magnetMode,
    stayInDrawingMode,
    drawingsLocked,
    drawingsHidden,
    favoriteTools,
    showFavoritesBar,
  } = drawingPrefs;
  const [zoomTrigger, setZoomTrigger] = useState(0);
  const [resetViewTrigger, setResetViewTrigger] = useState(0);

  // Undo / Redo drawing history stacks
  const [undoStack, setUndoStack] = useState<DrawingObject[][]>([]);
  const [redoStack, setRedoStack] = useState<DrawingObject[][]>([]);

  // Bar Replay State (matches TradingView Replay + Free Historical Date & Year Jump)
  const [replayActive, setReplayActive] = useState(false);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replayLimit, setReplayLimit] = useState<number>(80);
  const [replayTotalBars, setReplayTotalBars] = useState<number>(320);
  const [replayEndTime, setReplayEndTime] = useState<number | null>(null);
  const [replayDateInput, setReplayDateInput] = useState<string>('2022-11-09T12:00');
  const [replayNote, setReplayNote] = useState<string | null>(null);
  const [replaySelectMode, setReplaySelectMode] = useState(false);
  const [replaySpeedMs, setReplaySpeedMs] = useState<650 | 325 | 140>(650);

  const [indicatorModalOpen, setIndicatorModalOpen] = useState(false);
  const [colorModalOpen, setColorModalOpen] = useState(false);
  const [objectTreeOpen, setObjectTreeOpen] = useState(false);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [treeEditingDrawing, setTreeEditingDrawing] = useState<DrawingObject | null>(null);
  const [quickIntervalInput, setQuickIntervalInput] = useState<string | null>(null);
  const [indicatorSearch, setIndicatorSearch] = useState('');
  const [indicatorCat, setIndicatorCat] = useState<string>('ALL');

  const [editingIndicator, setEditingIndicator] = useState<IndicatorConfig | null>(null);
  const [layoutNameInput, setLayoutNameInput] = useState('');
  const [layoutMessage, setLayoutMessage] = useState<string | null>(null);

  useEffect(() => {
    const el = gridContainerRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      const h = Math.floor(el.clientHeight);
      if (w > 0 && h > 0) {
        setGridSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [fullscreen, appExpanded, zenMode, showDrawingRail, replayActive, layoutMessage]);

  const activePane = activeLayout.panes[selectedPaneIdx] || activeLayout.panes[0];

  const toggleFavoriteTool = (tool: DrawingToolType) => {
    const next = favoriteTools.includes(tool)
      ? favoriteTools.filter((t) => t !== tool)
      : [...favoriteTools, tool];
    void saveDrawingPrefs({ favoriteTools: next });
  };

  const cycleMagnetMode = () => {
    const next: MagnetMode = magnetMode === 'off' ? 'weak' : magnetMode === 'weak' ? 'strong' : 'off';
    void saveDrawingPrefs({ magnetMode: next });
  };

  const drawingsSnapshotRef = useRef<DrawingObject[]>(drawings);
  useEffect(() => {
    // Push to undo stack whenever user mutates drawings (ignoring identical references)
    if (drawingsSnapshotRef.current !== drawings && drawingsSnapshotRef.current.length !== drawings.length) {
      setUndoStack((prev) => [...prev.slice(-24), drawingsSnapshotRef.current]);
      setRedoStack([]);
    }
    drawingsSnapshotRef.current = drawings;
  }, [drawings]);

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, drawings]);
    drawingsSnapshotRef.current = prev;
    saveDrawings(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, drawings]);
    drawingsSnapshotRef.current = next;
    saveDrawings(next);
  };

  // Bar Replay auto-step timer
  useEffect(() => {
    if (!replayActive || !replayPlaying) return;
    const id = setInterval(() => {
      setReplayLimit((n) => {
        if (n >= replayTotalBars) {
          setReplayPlaying(false);
          return replayTotalBars;
        }
        return n + 1;
      });
    }, replaySpeedMs);
    return () => clearInterval(id);
  }, [replayActive, replayPlaying, replaySpeedMs, replayTotalBars]);

  const jumpReplayToDate = (dateStr: string) => {
    const ms = new Date(dateStr).getTime();
    if (!Number.isFinite(ms)) return;
    setReplayPlaying(false);
    setReplaySelectMode(false);
    setReplayNote(null);
    setReplayEndTime(Math.floor(ms / 1000));
  };

  const parseQuickInterval = (raw: string): Timeframe | null => {
    const t = raw.trim().toLowerCase();
    const map: Record<string, Timeframe> = {
      '1s': '1s', '5s': '5s', '15s': '15s', '30s': '30s',
      '1': '1m', '1m': '1m', '3': '3m', '3m': '3m', '5': '5m', '5m': '5m',
      '15': '15m', '15m': '15m', '30': '30m', '30m': '30m', '45': '45m', '45m': '45m',
      '60': '1h', '1h': '1h', '120': '2h', '2h': '2h', '240': '4h', '4h': '4h',
      'd': '1D', '1d': '1D', 'w': '1W', '1w': '1W', 'm': '1M', '1mo': '1M',
    };
    if (raw.trim() === '1M') return '1M';
    return map[t] || null;
  };

  // TradingView Keyboard Shortcuts (Alt+T/H/V/J/C/F/R/A, Ctrl+Z, Ctrl+Y, Esc, Quick Interval 1-9/,)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        const c = e.code;
        if (k === 't' || c === 'KeyT') { e.preventDefault(); setActiveTool('trendline'); }
        else if (k === 'h' || c === 'KeyH') { e.preventDefault(); setActiveTool('horizontal'); }
        else if (k === 'v' || c === 'KeyV') { e.preventDefault(); setActiveTool('vertical'); }
        else if (k === 'j' || c === 'KeyJ') { e.preventDefault(); setActiveTool('horizontal_ray'); }
        else if (k === 'c' || c === 'KeyC') { e.preventDefault(); setActiveTool('cross_line'); }
        else if (k === 'f' || c === 'KeyF') { e.preventDefault(); setActiveTool('fibonacci'); }
        else if (k === 'r' || c === 'KeyR') { e.preventDefault(); setResetViewTrigger((n) => n + 1); }
        else if (k === 'a' || c === 'KeyA') {
          e.preventDefault();
          const q = quotes[activePane.symbol];
          if (q?.price) handleQuickAlert(activePane.symbol, q.price);
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || e.code === 'KeyY')) {
        e.preventDefault();
        handleRedo();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && (/^[1-9]$/.test(e.key) || e.key === ',')) {
        e.preventDefault();
        setQuickIntervalInput(e.key === ',' ? '' : e.key);
      } else if (e.key === 'Escape') {
        if (quickIntervalInput !== null) setQuickIntervalInput(null);
        else if (replaySelectMode) setReplaySelectMode(false);
        else if (zenMode) setZenMode(false);
        else if (fullscreen) exitFullscreen();
        else if (activeTool !== 'cursor') setActiveTool('cursor');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool, undoStack, redoStack, drawings, activePane.symbol, quotes, quickIntervalInput, replaySelectMode, fullscreen, zenMode]);

  const persistActiveLayoutChange = (nextLayout: SavedChartLayout) => {
    setActiveLayout(nextLayout);
    const nextLayouts = layouts.some((l) => l.id === nextLayout.id)
      ? layouts.map((l) => (l.id === nextLayout.id ? nextLayout : l))
      : [nextLayout, ...layouts];
    void saveLayouts(nextLayouts);
  };

  const updatePane = (idx: number, patch: Partial<ChartPaneState>) => {
    const nextPanes = activeLayout.panes.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    const nextLayout: SavedChartLayout = {
      ...activeLayout,
      panes: nextPanes,
      updatedAt: new Date().toISOString(),
    };
    persistActiveLayoutChange(nextLayout);
    if (idx === 0 && patch.symbol && patch.symbol !== activeSymbol) {
      setActiveSymbol(patch.symbol);
    }
  };

  const handleGridChange = (grid: LayoutGrid) => {
    if (!limits.allowMultiLayout && grid !== '1x1') {
      setLayoutMessage('Split layouts require PRO or INSTITUTIONAL tier.');
      return;
    }
    const nextPanes = buildPanesForGrid(grid, activeLayout.panes);
    persistActiveLayoutChange({
      ...activeLayout,
      grid,
      panes: nextPanes,
      updatedAt: new Date().toISOString(),
    });
    setSelectedPaneIdx(0);
    setLayoutMessage(null);
  };

  const handleAddIndicator = (id: IndicatorConfig['id']) => {
    if (activePane.indicators.length >= limits.maxIndicators) {
      setLayoutMessage(`Current tier allows max ${limits.maxIndicators} indicators per pane.`);
      return;
    }
    const inst = createIndicatorInstance(id);
    updatePane(selectedPaneIdx, { indicators: [...activePane.indicators, inst] });
    logActivity({
      category: 'CHART',
      action: `Tambah Indikator ${inst.name}`,
      detail: `Dipasang pada ${activePane.symbol} (${activePane.timeframe})`,
      symbol: activePane.symbol,
    });
    setIndicatorModalOpen(false);
  };

  const handleSaveIndicator = (updated: IndicatorConfig) => {
    const next = activePane.indicators.map((i) =>
      i.instanceId === updated.instanceId ? updated : i
    );
    updatePane(selectedPaneIdx, { indicators: next });
    setEditingIndicator(null);
  };

  const handleToggleIndicatorVisibility = (idx: number, instanceId: string) => {
    const pane = activeLayout.panes[idx];
    if (!pane) return;
    const next = pane.indicators.map((i) =>
      i.instanceId === instanceId ? { ...i, visible: !i.visible } : i
    );
    updatePane(idx, { indicators: next });
  };

  const handleSaveLayoutTemplate = async () => {
    const name = layoutNameInput.trim() || activeLayout.name || `Template ${layouts.length + 1}`;
    const saved: SavedChartLayout = {
      ...activeLayout,
      id: activeLayout.id.startsWith('layout_') ? activeLayout.id : `layout_${Date.now()}`,
      name,
      updatedAt: new Date().toISOString(),
    };
    const exists = layouts.some((l) => l.id === saved.id);
    const nextLayouts = exists ? layouts.map((l) => (l.id === saved.id ? saved : l)) : [saved, ...layouts];
    await saveLayouts(nextLayouts);
    setActiveLayout(saved);
    setLayoutNameInput('');
    setLayoutMessage(`Saved template "${name}"`);
    logActivity({
      category: 'CHART',
      action: `Simpan Template: ${name}`,
      detail: `${saved.grid} layout · ${activePane.symbol}`,
      symbol: activePane.symbol,
    });
  };

  const handleQuickAlert = async (symbol: string, currentPrice: number) => {
    const target = Number((currentPrice * 1.002).toFixed(2));
    await saveAlerts([
      {
        id: `alert_${Date.now()}`,
        type: 'PRICE',
        symbol,
        condition: 'ABOVE',
        targetValue: target,
        message: `${symbol} crossed ${target}`,
        channels: ['web', 'browser'],
        active: true,
        triggered: false,
        createdAt: new Date().toISOString(),
      },
      ...alerts,
    ]);
    pushNotification({
      title: `Price Alert Created: ${symbol}`,
      body: `Will notify when ${symbol} trades above ${target}`,
      severity: 'success',
    });
    logActivity({
      category: 'ALERT',
      action: `Alert Harga ${symbol}`,
      detail: `Target ABOVE ${target}`,
      symbol,
    });
    setLayoutMessage(`Alert armed for ${symbol} @ ${target}`);
  };

  const filteredIndicators = useMemo(() => {
    return INDICATOR_CATALOG.filter((item) => {
      const matchCat = indicatorCat === 'ALL' || item.category === indicatorCat;
      const matchText =
        !indicatorSearch.trim() ||
        item.name.toLowerCase().includes(indicatorSearch.toLowerCase()) ||
        item.id.toLowerCase().includes(indicatorSearch.toLowerCase());
      return matchCat && matchText;
    });
  }, [indicatorCat, indicatorSearch]);

  const gridClass =
    activeLayout.grid === '1x1'
      ? 'grid-cols-1'
      : activeLayout.grid === '2x1'
      ? 'grid-cols-1 lg:grid-cols-2'
      : activeLayout.grid === '1x2'
      ? 'grid-cols-1'
      : 'grid-cols-1 lg:grid-cols-2';

  const isEnlarged = fullscreen || Boolean(appExpanded);
  const gapPx = isEnlarged ? 2 : 8;
  const isLgGrid = gridSize.width >= 1024;
  const rowsCount =
    activeLayout.grid === '1x1'
      ? 1
      : activeLayout.grid === '2x1'
      ? isLgGrid
        ? 1
        : 2
      : activeLayout.grid === '1x2'
      ? 2
      : isLgGrid
      ? 2
      : 4;
  const minPaneHeight = activeLayout.grid === '1x1' ? 280 : 235;
  const paneHeight = Math.max(
    minPaneHeight,
    Math.floor((gridSize.height - gapPx * Math.max(0, rowsCount - 1)) / rowsCount)
  );

  return (
    <div
      className={
        fullscreen
          ? `fixed inset-0 z-50 h-[100dvh] w-screen bg-black flex flex-col overflow-hidden safe-pt ${
              zenMode ? 'safe-pb' : ''
            }`
          : 'flex flex-col flex-1 min-h-0 h-full gap-1.5 overflow-hidden'
      }
    >
      {/* Floating Screenshot-1 Style Circular Close & Centered SBT Brand in Zen Fullscreen */}
      {fullscreen && zenMode && (
        <div className="fixed top-2.5 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 bg-black/80 border border-slate-700/80 rounded-full px-2.5 py-1 backdrop-blur-md shadow-2xl">
          <SbtLogo centered />
          <button
            type="button"
            aria-label="Show TradingView toolbar"
            onClick={() => setZenMode(false)}
            className="px-2.5 py-1 rounded-full bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-[11px] font-medium text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Toolbar
          </button>
          <button
            type="button"
            aria-label="Exit pure fullscreen"
            onClick={exitFullscreen}
            title="Keluar Layar Penuh (Esc)"
            className="w-7 h-7 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Management Bar (balanced compact sizing so chart stays wide & clean while keeping controls readable) */}
      {!(fullscreen && zenMode) && (
        <div
          className={`shrink-0 flex items-center justify-between gap-1.5 bg-[#0A0E17] border-slate-800/90 ${
            isEnlarged
              ? 'px-2.5 py-1 border-b rounded-none overflow-x-auto no-scrollbar min-h-[36px]'
              : 'flex-wrap border rounded-lg px-2 sm:px-2.5 py-1.5'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            {/* Active Pane Symbol Quick Switcher grouped by Asset Class */}
            <label className="text-xs text-slate-300 flex items-center gap-1.5 min-w-0">
              {!isEnlarged && <span className="shrink-0 hidden lg:inline font-medium text-slate-400">Pair</span>}
              <select
                aria-label="Select chart instrument"
                value={activePane.symbol}
                onChange={(e) => updatePane(selectedPaneIdx, { symbol: e.target.value })}
                className="w-32 sm:w-auto min-w-[140px] sm:min-w-[175px] max-w-[215px] text-[11px] sm:text-xs px-2 py-1 truncate bg-[#131B2B] border border-slate-700 text-slate-100 font-mono font-semibold rounded focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                {(
                  [
                    ['COMMODITIES', 'Commodities & Metals'],
                    ['CRYPTO', 'Crypto 24/7 (Binance Spot)'],
                    ['FOREX', 'Forex Majors'],
                    ['INDICES', 'Global Indices'],
                    ['BONDS', 'Bonds & Yields'],
                    ['STOCKS', 'Global & IDX Stocks'],
                  ] as const
                ).map(([assetClass, label]) => (
                  <optgroup key={assetClass} label={label} className="bg-[#0D131F] text-amber-400">
                    {INSTRUMENTS.filter((i) => i.assetClass === assetClass).map((i) => (
                      <option key={i.symbol} value={i.symbol} className="bg-[#131B2B] text-slate-100">
                        {i.symbol} — {i.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            {/* Mobile Drawing Rail Toggle */}
            <button
              type="button"
              onClick={() => setMobileRailOpen((o) => !o)}
              className={`md:hidden inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border shrink-0 ${
                mobileRailOpen
                  ? 'bg-[#2962FF]/20 border-[#2962FF]/60 text-blue-300'
                  : 'bg-[#131B2B] border-slate-700 text-slate-100'
              }`}
              title="Toggle Drawing Tools"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Tools</span>
            </button>

            {/* Desktop Collapsible Drawing Rail Toggle when Enlarged */}
            {isEnlarged && (
              <button
                type="button"
                aria-label={showDrawingRail ? 'Hide drawing tools rail' : 'Show drawing tools rail'}
                onClick={() => setShowDrawingRail((v) => !v)}
                className={`hidden md:inline-flex items-center gap-1 px-2 py-1 text-[11px] sm:text-xs font-medium rounded border shrink-0 transition-colors ${
                  showDrawingRail
                    ? 'bg-[#2962FF]/20 border-[#2962FF]/50 text-blue-300'
                    : 'bg-[#131B2B] border-slate-700 text-slate-300 hover:text-slate-100'
                }`}
                title={showDrawingRail ? 'Sembunyikan Toolbar Gambar' : 'Tampilkan Toolbar Gambar'}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>{showDrawingRail ? 'Tools' : 'Show Tools'}</span>
              </button>
            )}

            {/* TradingView Replay + Undo/Redo Strip */}
            <div className="flex items-center gap-0.5 bg-[#111722] p-0.5 rounded border border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setReplayActive((a) => {
                    const next = !a;
                    if (!next) {
                      setReplayEndTime(null);
                      setReplayNote(null);
                    }
                    return next;
                  });
                  setReplayPlaying(false);
                  setReplaySelectMode(false);
                  setReplayLimit(80);
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] rounded transition-colors ${
                  replayActive ? 'bg-[#2962FF] text-white font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
                title="Bar Replay Mode (Bebas Pilih Tanggal & Tahun)"
              >
                <Rewind className="w-3 h-3" />
                <span className="hidden sm:inline">Replay</span>
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                aria-label="Undo drawing"
                title="Undo (Ctrl+Z)"
                className="p-0.5 rounded text-slate-300 hover:text-white disabled:opacity-35"
              >
                <Undo2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                aria-label="Redo drawing"
                title="Redo (Ctrl+Y)"
                className="p-0.5 rounded text-slate-300 hover:text-white disabled:opacity-35"
              >
                <Redo2 className="w-3 h-3" />
              </button>
            </div>

            {/* Split-Screen Layout Switcher */}
            <div className="hidden sm:flex items-center gap-0.5 bg-[#131B2B] p-0.5 rounded border border-slate-800 shrink-0">
              <LayoutGridIcon className="w-3 h-3 text-slate-400 mx-0.5" />
              {(['1x1', '2x1', '1x2', '2x2'] as LayoutGrid[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleGridChange(g)}
                  className={`px-1.5 py-0.5 text-[11px] font-mono rounded transition-colors ${
                    activeLayout.grid === g
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {fullscreen && !zenMode && (
            <div
              data-testid="chart-fullscreen-center-brand"
              className="hidden 2xl:flex items-center justify-center shrink-0 px-2"
            >
              <SbtLogo centered compact />
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            {fullscreen && (
              <div
                data-testid="chart-fullscreen-live-equity"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] sm:text-xs font-mono font-semibold tabular-nums whitespace-nowrap ${
                  mt5Telemetry.connected && hasMt5Equity
                    ? 'bg-emerald-500/12 border-emerald-500/45 text-emerald-300'
                    : 'bg-[#131B2B] border-slate-700 text-slate-300'
                }`}
                title={
                  hasMt5Equity
                    ? mt5Telemetry.connected
                      ? 'MT5 Live Equity Real-Time'
                      : 'Menampilkan equity MT5 terakhir (menunggu koneksi MT5)'
                    : 'Belum terhubung ke MT5'
                }
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    mt5Telemetry.connected && hasMt5Equity
                      ? 'bg-emerald-400 animate-pulse'
                      : hasMt5Equity
                      ? 'bg-amber-400'
                      : 'bg-slate-500'
                  }`}
                />
                <span className="text-[10px] font-semibold uppercase text-slate-400">
                  MT5 Eq
                </span>
                <span className={hasMt5Equity ? 'text-slate-100' : 'text-slate-400'}>
                  {liveEquityVal !== null
                    ? `${liveEquityCurr} ${liveEquityVal.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`
                    : 'Offline'}
                </span>
                {hasMt5Equity && liveEquityFloat !== undefined && (
                  <span className={`hidden lg:inline text-[11px] ${liveEquityFloat >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    ({liveEquityFloat >= 0 ? '+' : '-'}
                    {Math.abs(liveEquityFloat).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                    )
                  </span>
                )}
              </div>
            )}
            <select
              aria-label="Load saved chart template"
              value={activeLayout.id}
              onChange={(e) => {
                const found = layouts.find((l) => l.id === e.target.value);
                if (found) setActiveLayout(found);
              }}
              className={`hidden sm:block bg-[#131B2B] border border-slate-700 text-slate-200 rounded truncate ${
                isEnlarged ? 'text-[11px] px-1.5 py-0.5 max-w-[110px]' : 'text-xs px-2 py-1 max-w-[140px]'
              }`}
            >
              {layouts.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>

            {!isEnlarged && (
              <input
                type="text"
                placeholder="Template..."
                value={layoutNameInput}
                onChange={(e) => setLayoutNameInput(e.target.value)}
                className="bg-[#131B2B] border border-slate-700 text-slate-200 text-xs rounded px-2 py-1 w-24 focus:outline-none focus:border-amber-500 hidden lg:block"
              />
            )}
            <button
              type="button"
              onClick={handleSaveLayoutTemplate}
              className={`inline-flex items-center gap-1 font-medium bg-amber-500 hover:bg-amber-400 text-slate-950 rounded transition-colors whitespace-nowrap shrink-0 ${
                isEnlarged ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
              }`}
            >
              <Save className="w-3 h-3" />
              <span className="hidden sm:inline">Save</span>
            </button>

            {fullscreen && (
              <button
                type="button"
                aria-label="Pure Clean Fullscreen"
                onClick={() => setZenMode(true)}
                title="Mode Bersih Tanpa Toolbar (Tampilan Penuh)"
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-[#131B2B] border border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Monitor className="w-3 h-3" />
                <span className="hidden md:inline">Bersih</span>
              </button>
            )}

            <button
              type="button"
              aria-label={fullscreen ? 'Exit Enlarged Fullscreen' : 'Enlarge Chart Fullscreen'}
              onClick={toggleFullscreen}
              className={`inline-flex items-center gap-1 font-medium rounded border whitespace-nowrap shrink-0 ${
                isEnlarged ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
              } ${
                fullscreen
                  ? 'bg-rose-600/90 hover:bg-rose-500 border-rose-500 text-white'
                  : 'bg-[#131B2B] hover:bg-slate-800 border-slate-700 text-amber-400'
              }`}
            >
              {fullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
              <span>{fullscreen ? 'Keluar' : 'Expand'}</span>
            </button>
          </div>
        </div>
      )}

      {layoutMessage && (
        <div className="flex items-center justify-between bg-[#0D131F] border border-amber-500/40 text-amber-300 text-xs px-3 py-2 rounded">
          <span>{layoutMessage}</span>
          <button type="button" onClick={() => setLayoutMessage(null)} className="text-slate-400 hover:text-slate-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {replayActive && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1E222D] border border-[#2962FF]/60 text-slate-100 text-xs px-3 py-2 rounded-lg">
          <div className="flex flex-wrap items-center gap-2 font-mono">
            <Rewind className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span className="font-semibold">Bar Replay</span>
            <span className="text-slate-400">· Bar #{replayLimit}/{replayTotalBars}</span>
            {replayNote && (
              <span className="text-amber-300 text-[11px] font-sans bg-amber-950/50 border border-amber-500/30 px-2 py-0.5 rounded">
                {replayNote}
              </span>
            )}
          </div>

          {/* Free Date & Year Historical Jump Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="datetime-local"
              aria-label="Pilih tanggal dan tahun replay"
              min="2000-01-01T00:00"
              max="2026-12-31T23:59"
              value={replayDateInput}
              onChange={(e) => setReplayDateInput(e.target.value)}
              className="bg-[#131722] border border-slate-600 rounded px-2 py-1 text-[11px] font-mono text-slate-100 focus:outline-none focus:border-[#2962FF]"
            />
            <button
              type="button"
              onClick={() => jumpReplayToDate(replayDateInput)}
              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px]"
              title="Muat data historis tepat pada tanggal & tahun pilihan"
            >
              Loncat Tanggal
            </button>
            <div className="flex flex-wrap items-center gap-1 bg-[#131722] border border-slate-700 rounded p-0.5 font-mono text-[10px]">
              {[
                ['2018', '2018-06-15T12:00'],
                ['2020', '2020-03-16T12:00'],
                ['2022', '2022-11-09T12:00'],
                ['2023', '2023-06-15T12:00'],
                ['2024', '2024-04-15T12:00'],
                ['2025', '2025-02-01T12:00'],
              ].map(([yr, iso]) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    setReplayDateInput(iso);
                    jumpReplayToDate(iso);
                  }}
                  className="px-1.5 py-0.5 rounded text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  {yr}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setReplayPlaying(false);
                setReplaySelectMode((s) => !s);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors ${
                replaySelectMode ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-[#2A2E39] hover:bg-slate-700'
              }`}
              title="Jump to Bar (Scissors): click any candle on chart"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{replaySelectMode ? 'Klik Candle...' : 'Pilih Bar'}</span>
            </button>
            <button
              type="button"
              onClick={() => setReplayLimit((n) => Math.max(15, n - 5))}
              className="px-2 py-1 rounded bg-[#2A2E39] hover:bg-slate-700"
              title="Mundur 5 Bar"
            >
              -5
            </button>
            <button
              type="button"
              onClick={() => {
                setReplaySelectMode(false);
                setReplayPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2962FF] hover:bg-blue-500 text-white font-medium"
            >
              {replayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {replayPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => setReplayLimit((n) => Math.min(replayTotalBars, n + 1))}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#2A2E39] hover:bg-slate-700"
              title="Maju 1 Bar"
            >
              <StepForward className="w-3.5 h-3.5" />
              Step
            </button>
            <button
              type="button"
              onClick={() => setReplayLimit((n) => Math.min(replayTotalBars, n + 5))}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#2A2E39] hover:bg-slate-700"
              title="Maju 5 Bar"
            >
              <FastForward className="w-3.5 h-3.5" />
            </button>
            <div className="inline-flex items-center rounded bg-[#131722] border border-slate-700 p-0.5 font-mono text-[11px]">
              {([
                ['1x', 650],
                ['2x', 325],
                ['5x', 140],
              ] as const).map(([label, ms]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setReplaySpeedMs(ms)}
                  className={`px-1.5 py-0.5 rounded ${
                    replaySpeedMs === ms ? 'bg-[#2962FF] text-white font-semibold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setReplayPlaying(false);
                setReplaySelectMode(false);
                setReplayEndTime(null);
                setReplayNote(null);
                setReplayLimit(80);
              }}
              className="p-1 rounded bg-[#2A2E39] hover:bg-slate-700"
              title="Reset ke Data Terbaru"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setReplayPlaying(false);
                setReplaySelectMode(false);
                setReplayEndTime(null);
                setReplayNote(null);
                setReplayActive(false);
              }}
              className="px-2 py-1 rounded text-rose-300 hover:bg-rose-950/50"
            >
              Exit
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace: TradingView Nested Left Drawing Rail + Full-Height Multi-Pane Chart Grid */}
      <div
        className={`flex-1 min-h-0 flex items-stretch overflow-hidden ${
          isEnlarged ? 'gap-0' : 'gap-1.5'
        }`}
      >
        {!(fullscreen && zenMode) && (!isEnlarged || showDrawingRail || mobileRailOpen) && (
          <div
            className={
              mobileRailOpen
                ? 'fixed left-1.5 top-24 z-50 md:static md:z-auto shrink-0 shadow-2xl md:shadow-none'
                : 'hidden md:block shrink-0'
            }
          >
            <TradingViewDrawingRail
              activeTool={activeTool}
              onSelectTool={(t) => {
                setActiveTool(t);
                if (mobileRailOpen) setMobileRailOpen(false);
              }}
              onZoomIn={() => setZoomTrigger((z) => z + 1)}
              magnetMode={magnetMode}
              onCycleMagnet={cycleMagnetMode}
              stayInDrawingMode={stayInDrawingMode}
              onToggleStayInDrawingMode={() => saveDrawingPrefs({ stayInDrawingMode: !stayInDrawingMode })}
              drawingsLocked={drawingsLocked}
              onToggleLockDrawings={() => saveDrawingPrefs({ drawingsLocked: !drawingsLocked })}
              drawingsHidden={drawingsHidden}
              onToggleHideDrawings={() => saveDrawingPrefs({ drawingsHidden: !drawingsHidden })}
              favoriteTools={favoriteTools}
              onToggleFavorite={toggleFavoriteTool}
              showFavoritesBar={showFavoritesBar}
              onToggleShowFavoritesBar={() => saveDrawingPrefs({ showFavoritesBar: !showFavoritesBar })}
              onClearDrawings={() => {
                saveDrawings(drawings.filter((d) => d.symbol !== activePane.symbol));
                setSelectedDrawingId(null);
              }}
              edgeToEdge={isEnlarged}
              compact={activeLayout.panes.length > 1}
            />
          </div>
        )}

        {/* Chart Panes Grid */}
        <div
          ref={gridContainerRef}
          className={`flex-1 min-w-0 min-h-0 grid ${gridClass} ${
            isEnlarged ? 'gap-0.5 bg-slate-900' : 'gap-2'
          } ${activeLayout.grid === '1x1' ? 'overflow-hidden' : 'overflow-y-auto touch-scroll'}`}
        >
          {activeLayout.panes.map((pane, idx) => (
            <div
              key={pane.paneId}
              onClick={() => setSelectedPaneIdx(idx)}
              className={`min-w-0 min-h-0 transition-colors ${
                isEnlarged ? 'rounded-none' : 'rounded-lg'
              } ${
                selectedPaneIdx === idx && activeLayout.panes.length > 1
                  ? 'ring-1 ring-amber-500/60'
                  : ''
              }`}
            >
              <ChartPane
                pane={pane}
                activeTool={selectedPaneIdx === idx ? activeTool : 'cursor'}
                magnetMode={magnetMode}
                stayInDrawingMode={stayInDrawingMode}
                drawingsLocked={drawingsLocked}
                drawingsHidden={drawingsHidden}
                favoriteTools={favoriteTools}
                showFavoritesBar={showFavoritesBar}
                onSelectTool={setActiveTool}
                onHideFavoritesBar={() => saveDrawingPrefs({ showFavoritesBar: false })}
                zoomTrigger={selectedPaneIdx === idx ? zoomTrigger : 0}
                resetViewTrigger={selectedPaneIdx === idx ? resetViewTrigger : 0}
                replayLimit={replayActive && selectedPaneIdx === idx ? replayLimit : null}
                replayEndTime={replayActive && selectedPaneIdx === idx ? replayEndTime : null}
                replaySelectMode={replayActive && selectedPaneIdx === idx && replaySelectMode}
                onSelectReplayBar={(barIdx) => {
                  setReplayLimit(barIdx);
                  setReplaySelectMode(false);
                  setReplayPlaying(false);
                }}
                onReplayHistoryLoaded={(cutoffIdx, totalBars, effectiveTf) => {
                  if (selectedPaneIdx !== idx) return;
                  setReplayTotalBars(totalBars);
                  if (replayEndTime) {
                    setReplayLimit(cutoffIdx);
                    if (effectiveTf && effectiveTf !== pane.timeframe) {
                      setReplayNote(`Auto-adjusted historis: ${effectiveTf}`);
                    }
                  }
                }}
                externalSelectedDrawingId={selectedPaneIdx === idx ? selectedDrawingId : undefined}
                onSelectedDrawingChange={setSelectedDrawingId}
                onOpenObjectTree={() => {
                  setSelectedPaneIdx(idx);
                  setObjectTreeOpen(true);
                }}
                isExpanded={isEnlarged}
                minimalChrome={isEnlarged}
                onToggleExpand={toggleFullscreen}
                onToolComplete={() => setActiveTool('cursor')}
                onUpdatePane={(patch) => updatePane(idx, patch)}
                onOpenIndicators={() => {
                  setSelectedPaneIdx(idx);
                  setIndicatorModalOpen(true);
                }}
                onOpenColors={() => setColorModalOpen(true)}
                onEditIndicator={(ind) => {
                  setSelectedPaneIdx(idx);
                  setEditingIndicator(ind);
                }}
                onToggleIndicatorVisibility={(instanceId) => handleToggleIndicatorVisibility(idx, instanceId)}
                onRemoveIndicator={(instanceId) => {
                  const next = pane.indicators.filter((i) => i.instanceId !== instanceId);
                  updatePane(idx, { indicators: next });
                }}
                onQuickAlert={handleQuickAlert}
                compact={activeLayout.panes.length > 1}
                height={paneHeight}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Feature Menu Dock inside enlarged ChartTerminal */}
      {fullscreen && !zenMode && (
        <BottomFeatureDock
          compact={true}
          onSelectFeature={(id) => {
            if (id !== 'chart') {
              setFullscreen(false);
              setZenMode(false);
              onSwitchFeatureFromExpand?.();
            }
          }}
        />
      )}

      {/* Technical Indicators Library Modal */}
      {indicatorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-label="Technical Indicators Library">
          <div className="w-full max-w-2xl bg-[#0D131F] border border-slate-700 rounded-lg overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-100">
                Technical Indicators &amp; Institutional SMC ({INDICATOR_CATALOG.length})
              </h3>
              <button
                type="button"
                aria-label="Close indicators modal"
                onClick={() => setIndicatorModalOpen(false)}
                className="text-slate-400 hover:text-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={indicatorSearch}
                    onChange={(e) => setIndicatorSearch(e.target.value)}
                    placeholder="Search EMA, Supertrend, RSI, Order Blocks, Volume Profile..."
                    className="w-full bg-[#131B2B] border border-slate-700 rounded pl-9 pr-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex flex-wrap gap-1 bg-[#131B2B] p-1 rounded border border-slate-800">
                  {['ALL', 'Trend', 'Momentum', 'Volatility', 'Volume', 'Structure & SMC'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setIndicatorCat(cat)}
                      className={`px-2.5 py-1 text-xs rounded transition-colors ${
                        indicatorCat === cat ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70 border border-slate-800 rounded">
                {filteredIndicators.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-[#131B2B]">
                    <div>
                      <div className="text-sm font-medium text-slate-100">{item.name}</div>
                      <div className="text-xs text-slate-400">
                        {item.category} · {item.placement} · {item.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddIndicator(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TradingView-style Indicator Inputs & Style Modal */}
      <IndicatorEditorModal
        indicator={editingIndicator}
        onClose={() => setEditingIndicator(null)}
        onSave={handleSaveIndicator}
      />

      {/* Chart Colors & Appearance Customization Modal */}
      <ChartColorModal
        open={colorModalOpen}
        appearance={chartAppearance}
        onClose={() => setColorModalOpen(false)}
        onSave={saveChartAppearance}
      />

      {/* TradingView Object Tree Panel */}
      <ObjectTreeModal
        open={objectTreeOpen}
        symbol={activePane.symbol}
        indicators={activePane.indicators}
        drawings={drawings.filter((d) => d.symbol === activePane.symbol)}
        selectedDrawingId={selectedDrawingId}
        onClose={() => setObjectTreeOpen(false)}
        onSelectDrawing={(id) => setSelectedDrawingId(id)}
        onEditDrawing={(drw) => setTreeEditingDrawing(drw)}
        onToggleDrawingVisibility={(drw) =>
          saveDrawings(
            drawings.map((d) =>
              d.id === drw.id ? { ...d, visible: d.visible === false ? true : false } : d
            )
          )
        }
        onToggleDrawingLock={(drw) =>
          saveDrawings(
            drawings.map((d) => (d.id === drw.id ? { ...d, locked: !d.locked } : d))
          )
        }
        onReorderDrawing={(id, dir) =>
          saveDrawings(reorderDrawingZOrder(drawings, id, dir))
        }
        onDeleteDrawing={(id) => {
          saveDrawings(drawings.filter((d) => d.id !== id));
          if (selectedDrawingId === id) setSelectedDrawingId(null);
        }}
        onEditIndicator={(ind) => setEditingIndicator(ind)}
        onToggleIndicatorVisibility={(instanceId) =>
          handleToggleIndicatorVisibility(selectedPaneIdx, instanceId)
        }
        onRemoveIndicator={(instanceId) => {
          const next = activePane.indicators.filter((i) => i.instanceId !== instanceId);
          updatePane(selectedPaneIdx, { indicators: next });
        }}
      />

      <DrawingSettingsModal
        drawing={treeEditingDrawing}
        decimals={getInstrument(activePane.symbol).decimals}
        onClose={() => setTreeEditingDrawing(null)}
        onSave={(updated) =>
          saveDrawings(drawings.map((d) => (d.id === updated.id ? updated : d)))
        }
      />

      {/* TradingView Quick Interval Jump Popup (triggered by typing numbers 1-9 or ,) */}
      {quickIntervalInput !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55"
          role="dialog"
          aria-label="Change Interval"
          onMouseDown={() => setQuickIntervalInput(null)}
        >
          <div
            className="bg-[#1E222D] border border-slate-600 rounded-lg px-5 py-4 shadow-2xl w-72 text-center space-y-2"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Change Interval
            </div>
            <input
              type="text"
              autoFocus
              value={quickIntervalInput}
              placeholder="e.g. 5, 15, 60, 4h, D, W"
              onChange={(e) => setQuickIntervalInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const tf = parseQuickInterval(quickIntervalInput);
                  if (tf) updatePane(selectedPaneIdx, { timeframe: tf });
                  setQuickIntervalInput(null);
                } else if (e.key === 'Escape') {
                  setQuickIntervalInput(null);
                }
              }}
              className="w-full bg-[#131722] border border-[#2962FF] rounded px-3 py-2 text-center font-mono text-lg font-bold text-white focus:outline-none"
            />
            <div className="text-[11px] text-slate-400">
              Press Enter to apply · Esc to cancel
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
