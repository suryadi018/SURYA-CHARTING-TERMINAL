import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ColorType,
  CrosshairMode,
  LineStyle,
  PriceScaleMode,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Logical,
  type Time,
} from 'lightweight-charts';
import {
  AlertCircle,
  BarChart2,
  Bell,
  Camera,
  Eye,
  EyeOff,
  GitCompareArrows,
  Layers,
  Maximize2,
  Minimize2,
  Palette,
  Settings2,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  calcADX,
  calcAroon,
  calcATR,
  calcBollingerBands,
  calcCCI,
  calcCMF,
  calcDonchianChannels,
  calcEMA,
  calcFibonacciLevels,
  calcIchimoku,
  calcKeltnerChannels,
  calcMACD,
  calcMFI,
  calcMomentum,
  calcOBV,
  calcParabolicSAR,
  calcPivotPoints,
  calcROC,
  calcRSI,
  calcSMA,
  calcStdDev,
  calcStochastic,
  calcStochRSI,
  calcSupertrend,
  calcVolumeProfile,
  calcVWAP,
  calcVWMA,
  calcWilliamsR,
  calcWMA,
  detectMarketStructure,
  detectSupportResistance,
  toHeikinAshi,
  toRenko,
} from '../lib/indicators';
import {
  formatBarCountdown,
  getBarBucketTime,
  timeframeToSeconds,
} from '../lib/chartUtils';
import {
  DEFAULT_TRADINGVIEW_FIB_SLOTS,
  computeCrossTimeframeViewportRange,
  findNearestBar,
  getDefaultColorForTool,
  getRequiredPointsForTool,
  getToolDisplayName,
  hasExceededDragThreshold,
  isCursorMode,
  isDrawingVisibleOnTimeframe,
  logicalToUnixTime,
  reorderDrawingZOrder,
  resolveMagnetSnap,
  snapScreenPointShift,
  supportsPressDragDraw,
  unixTimeToLogical,
  type ScreenPoint,
  type TimeframeViewportSnapshot,
} from '../lib/drawingUtils';
import { calculatePositionPnL } from '../lib/analytics';
import { getInstrument } from '../lib/instruments';
import {
  buildForwardedWheelInit,
  pickUnderlyingChartTarget,
  shouldForwardWheelEvent,
} from '../lib/chartInteraction';
import { safeParseJson } from '../lib/safeJson';
import { useTerminal } from '../context/TerminalContext';
import { ChartContextMenu } from './ChartContextMenu';
import { ChartTradeTicket } from './ChartTradeTicket';
import { DrawingFloatingToolbar } from './DrawingFloatingToolbar';
import { DrawingSettingsModal } from './DrawingSettingsModal';
import { DrawingSvgRenderer } from './DrawingSvgRenderer';
import { FavoriteToolsToolbar } from './FavoriteToolsToolbar';
import type {
  ChartPaneState,
  ChartType,
  DrawingObject,
  DrawingPoint,
  DrawingToolType,
  FeedStatus,
  IndicatorConfig,
  MagnetMode,
  OHLCVBar,
  PortfolioPosition,
  Timeframe,
} from '../types/terminal';

interface ChartPaneProps {
  pane: ChartPaneState;
  activeTool: DrawingToolType;
  magnetMode?: MagnetMode;
  stayInDrawingMode?: boolean;
  drawingsLocked?: boolean;
  drawingsHidden?: boolean;
  favoriteTools?: DrawingToolType[];
  showFavoritesBar?: boolean;
  onSelectTool?: (tool: DrawingToolType) => void;
  onHideFavoritesBar?: () => void;
  zoomTrigger?: number;
  resetViewTrigger?: number;
  replayLimit?: number | null;
  replayEndTime?: number | null;
  replaySelectMode?: boolean;
  onSelectReplayBar?: (barIndex: number) => void;
  onReplayHistoryLoaded?: (cutoffIndex: number, totalBars: number, effectiveTf?: Timeframe) => void;
  externalSelectedDrawingId?: string | null;
  onSelectedDrawingChange?: (id: string | null) => void;
  onOpenObjectTree?: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onToolComplete: () => void;
  onUpdatePane: (patch: Partial<ChartPaneState>) => void;
  onOpenIndicators: () => void;
  onOpenColors?: () => void;
  onEditIndicator: (ind: IndicatorConfig) => void;
  onToggleIndicatorVisibility?: (instanceId: string) => void;
  onRemoveIndicator: (instanceId: string) => void;
  onQuickAlert: (symbol: string, price: number) => void;
  compact?: boolean;
  minimalChrome?: boolean;
  height?: number;
}

const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: 'candlestick', label: 'Candles' },
  { id: 'hollow', label: 'Hollow' },
  { id: 'heikin_ashi', label: 'Heikin Ashi' },
  { id: 'bar', label: 'OHLC Bars' },
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
  { id: 'baseline', label: 'Baseline' },
  { id: 'renko', label: 'Renko' },
  { id: 'point_figure', label: 'Point & Fig' },
];

const QUICK_TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1h', '4h', '1D', '1W'];

const TIMEFRAMES: Timeframe[] = [
  '1s', '5s', '15s', '30s',
  '1m', '3m', '5m', '15m', '30m', '45m',
  '1h', '2h', '4h',
  '1D', '1W', '1M',
];

const COMPARE_SYMBOLS = [
  'DXY', 'XAUUSD', 'XAGUSD', 'US10Y', 'EURUSD', 'GBPUSD',
  'BTCUSD', 'ETHUSD', 'SOLUSD', 'BNBUSD', 'XRPUSD', 'DOGEUSD', 'ADAUSD', 'SPX500',
];

function toLwLineStyle(style?: 'solid' | 'dashed' | 'dotted'): LineStyle {
  if (style === 'dashed') return LineStyle.Dashed;
  if (style === 'dotted') return LineStyle.Dotted;
  return LineStyle.Solid;
}

export function ChartPane({
  pane,
  activeTool,
  magnetMode = 'off',
  stayInDrawingMode = false,
  drawingsLocked = false,
  drawingsHidden = false,
  favoriteTools = [],
  showFavoritesBar = false,
  onSelectTool,
  onHideFavoritesBar,
  zoomTrigger = 0,
  resetViewTrigger = 0,
  replayLimit = null,
  replayEndTime = null,
  replaySelectMode = false,
  onSelectReplayBar,
  onReplayHistoryLoaded,
  externalSelectedDrawingId,
  onSelectedDrawingChange,
  onOpenObjectTree,
  isExpanded = false,
  onToggleExpand,
  onToolComplete,
  onUpdatePane,
  onOpenIndicators,
  onOpenColors,
  onEditIndicator,
  onToggleIndicatorVisibility,
  onRemoveIndicator,
  onQuickAlert,
  compact = false,
  minimalChrome = false,
  height = 540,
}: ChartPaneProps) {
  const {
    quotes,
    drawings,
    saveDrawings,
    positions,
    savePositions,
    pushNotification,
    apiFetch,
    chartAppearance,
  } = useTerminal();
  const inst = getInstrument(pane.symbol);
  const liveQuote = quotes[pane.symbol];

  const [bars, setBars] = useState<OHLCVBar[]>([]);
  const [dataVersion, setDataVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingOlderHistory, setLoadingOlderHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hudIndicatorsExpanded, setHudIndicatorsExpanded] = useState(true);
  const [feedMeta, setFeedMeta] = useState<{ source: string; feedStatus: FeedStatus; lastUpdated: string }>({
    source: 'Connecting',
    feedStatus: 'LIVE_POLL',
    lastUpdated: '',
  });
  const [hoveredBar, setHoveredBar] = useState<OHLCVBar | null>(null);
  const [pendingPoints, setPendingPoints] = useState<DrawingPoint[]>([]);
  const [hoverPoint, setHoverPoint] = useState<DrawingPoint | null>(null);
  const [pointerPx, setPointerPx] = useState<{ x: number; y: number } | null>(null);
  const [brushPoints, setBrushPoints] = useState<DrawingPoint[]>([]);
  const [isBrushing, setIsBrushing] = useState(false);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [hoveredDrawingId, setHoveredDrawingId] = useState<string | null>(null);
  const [editingDrawing, setEditingDrawing] = useState<DrawingObject | null>(null);
  const [anchorMenuPos, setAnchorMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [inlineTextPrompt, setInlineTextPrompt] = useState<{
    point: DrawingPoint;
    tool: DrawingToolType;
    screen: { x: number; y: number };
    value: string;
  } | null>(null);
  const [dragState, setDragState] = useState<{
    drawingId: string;
    handleIndex: number; // -1 means drag whole body
    startMousePt: DrawingPoint;
    originalPoints: DrawingPoint[];
  } | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const [countdown, setCountdown] = useState(() => formatBarCountdown(pane.timeframe));
  const [livePriceY, setLivePriceY] = useState<number | null>(null);
  const [canvasDims, setCanvasDims] = useState<{ width: number; height: number }>({ width: 900, height });
  const [scaleMode, setScaleMode] = useState<'normal' | 'log' | 'percent'>('normal');
  const [autoScale, setAutoScale] = useState(true);
  const [utcClock, setUtcClock] = useState(() => new Date().toISOString().slice(11, 19));
  const [compareBars, setCompareBars] = useState<OHLCVBar[]>([]);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    priceAtCursor: number;
    drawing: DrawingObject | null;
  } | null>(null);
  const [tradeTicket, setTradeTicket] = useState<{
    open: boolean;
    side: 'LONG' | 'SHORT';
    initialEntryPrice?: number;
    initialStopLoss?: number;
    initialTakeProfit?: number;
    editingPosition?: PortfolioPosition | null;
  } | null>(null);
  const [draggingPositionLine, setDraggingPositionLine] = useState<{
    positionId: string;
    field: 'stopLoss' | 'takeProfit';
    price: number;
  } | null>(null);
  const draggingPositionLineRef = useRef(draggingPositionLine);
  draggingPositionLineRef.current = draggingPositionLine;

  const mainContainerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const oscWrapperRef = useRef<HTMLDivElement>(null);
  const oscContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<any> | null>(null);
  const compareSeriesRef = useRef<ISeriesApi<any> | null>(null);
  const oscChartRef = useRef<IChartApi | null>(null);
  const oscOffsetRef = useRef<number>(0);
  const isSyncingScaleRef = useRef(false);
  const pointerDownPxRef = useRef<{ x: number; y: number } | null>(null);
  const hasMovedRef = useRef(false);
  const drawPressRef = useRef<{
    startPx: { x: number; y: number };
    startPt: DrawingPoint;
    dragged: boolean;
  } | null>(null);
  const suppressNextSvgClickRef = useRef(false);
  const suppressHudClickRef = useRef(false);
  const canvasDownPxRef = useRef<{ x: number; y: number } | null>(null);
  const panForwardRef = useRef<{
    startX: number;
    startY: number;
    screenX: number;
    screenY: number;
    button: number;
    container: HTMLElement;
    active: boolean;
    onShortClick?: () => void;
  } | null>(null);
  const barsRef = useRef<OHLCVBar[]>([]);
  barsRef.current = bars;
  const hasMoreHistoryRef = useRef(false);
  const loadingOlderRef = useRef(false);
  const oldestAttemptedBeforeRef = useRef<number | null>(null);
  const pendingViewportRestoreRef = useRef<{ from?: number; to?: number; fitAll?: boolean } | null>(null);
  const skipNextEdgeLoadRef = useRef(false);
  const activeSessionKeyRef = useRef('');
  const updateMainChartBarsInPlaceRef = useRef<((merged: OHLCVBar[]) => void) | null>(null);
  const updateOscChartBarsInPlaceRef = useRef<((merged: OHLCVBar[]) => void) | null>(null);
  const lastTimeframeViewRef = useRef<TimeframeViewportSnapshot | null>(null);
  const currentTimeframeRef = useRef<Timeframe>(pane.timeframe);
  currentTimeframeRef.current = pane.timeframe;

  const activeBars = useMemo(() => {
    if (replayLimit && replayLimit > 0 && replayLimit < bars.length) {
      return bars.slice(0, replayLimit);
    }
    return bars;
  }, [bars, replayLimit]);
  const activeBarsRef = useRef<OHLCVBar[]>([]);
  activeBarsRef.current = activeBars;

  const oscillatorIndicators = useMemo(
    () => pane.indicators.filter((i) => i.visible && i.placement === 'oscillator'),
    [pane.indicators]
  );

  // Real-time 1-second candle close countdown timer & UTC clock
  useEffect(() => {
    const updateClock = () => {
      setCountdown(formatBarCountdown(pane.timeframe));
      setUtcClock(new Date().toISOString().slice(11, 19));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [pane.timeframe]);

  // Reset pending drawing points when switching tools or symbol
  useEffect(() => {
    setPendingPoints([]);
    setHoverPoint(null);
    setBrushPoints([]);
    setIsBrushing(false);
    setDragState(null);
    pointerDownPxRef.current = null;
    hasMovedRef.current = false;
    drawPressRef.current = null;
  }, [activeTool, pane.symbol]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        setPendingPoints([]);
        setHoverPoint(null);
        setBrushPoints([]);
        setIsBrushing(false);
        setInlineTextPrompt(null);
        selectDrawing(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedDrawingId && !drawingsLocked) {
        const target = drawings.find((d) => d.id === selectedDrawingId);
        if (target && !target.locked) {
          saveDrawings(drawings.filter((d) => d.id !== selectedDrawingId));
          selectDrawing(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDrawingId, drawings, saveDrawings, drawingsLocked]);

  // 1. Fetch historical OHLCV data on symbol/timeframe/replayEndTime change
  useEffect(() => {
    let cancelled = false;
    const sessionKey = `${pane.symbol}_${pane.timeframe}_${replayEndTime || 0}`;
    activeSessionKeyRef.current = sessionKey;
    hasMoreHistoryRef.current = false;
    loadingOlderRef.current = false;
    oldestAttemptedBeforeRef.current = null;
    pendingViewportRestoreRef.current = null;
    skipNextEdgeLoadRef.current = false;
    setLoadingOlderHistory(false);
    setLoading(true);
    setError(null);
    const endParam = replayEndTime && replayEndTime > 0 ? `&endTime=${Math.floor(replayEndTime)}` : '';
    apiFetch(
      `/api/market/history?symbol=${encodeURIComponent(pane.symbol)}&timeframe=${encodeURIComponent(pane.timeframe)}&limit=2500${endParam}`
    )
      .then(async (res) => {
        const data = await safeParseJson(res);
        if (!res.ok) throw new Error(data.error || 'Failed to load historical data');
        if (cancelled) return;
        const incoming: OHLCVBar[] = data.bars || [];
        hasMoreHistoryRef.current = Boolean(data.hasMoreHistory);
        setBars(incoming);
        barsRef.current = incoming;
        setDataVersion((v) => v + 1);
        setFeedMeta({
          source: data.source || 'Market Feed',
          feedStatus: data.feedStatus || 'LIVE_POLL',
          lastUpdated: data.lastUpdated || new Date().toISOString(),
        });
        if (incoming.length > 0 && typeof data.cutoffIndex === 'number') {
          onReplayHistoryLoaded?.(data.cutoffIndex, incoming.length, data.timeframe as Timeframe | undefined);
        } else if (incoming.length > 0) {
          onReplayHistoryLoaded?.(Math.min(80, Math.max(15, Math.floor(incoming.length * 0.4))), incoming.length, data.timeframe as Timeframe | undefined);
        }
        if (data.error && incoming.length === 0) {
          setError(data.error);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to fetch chart data');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pane.symbol, pane.timeframe, replayEndTime, apiFetch]);

  const loadOlderHistory = async (fitAllAfterLoad = false) => {
    if (replayEndTime && replayEndTime > 0) return;
    if (!hasMoreHistoryRef.current || loadingOlderRef.current) return;
    const current = barsRef.current;
    if (current.length === 0) return;
    const earliestTime = current[0].time;
    if (oldestAttemptedBeforeRef.current !== null && oldestAttemptedBeforeRef.current <= earliestTime) {
      return;
    }
    const requestSessionKey = activeSessionKeyRef.current;
    oldestAttemptedBeforeRef.current = earliestTime;
    loadingOlderRef.current = true;
    setLoadingOlderHistory(true);
    try {
      const res = await apiFetch(
        `/api/market/history?symbol=${encodeURIComponent(pane.symbol)}&timeframe=${encodeURIComponent(pane.timeframe)}&limit=2500&before=${earliestTime}`
      );
      const data = await safeParseJson(res);
      if (activeSessionKeyRef.current !== requestSessionKey) return;
      if (!res.ok) return;
      const older: OHLCVBar[] = Array.isArray(data.bars) ? data.bars : [];
      hasMoreHistoryRef.current = Boolean(data.hasMoreHistory) && older.length > 0;
      if (older.length === 0) return;

      const latestCurrent = barsRef.current;
      const existingTimes = new Set(latestCurrent.map((b) => b.time));
      const newOlder = older.filter((b) => !existingTimes.has(b.time) && b.time < latestCurrent[0].time);
      if (newOlder.length === 0) return;

      const merged = [...newOlder, ...latestCurrent].sort((a, b) => a.time - b.time);
      const prependedCount = newOlder.length;
      const canUpdateInPlace =
        pane.chartType !== 'renko' &&
        pane.chartType !== 'point_figure' &&
        Boolean(updateMainChartBarsInPlaceRef.current) &&
        Boolean(chartRef.current);

      if (canUpdateInPlace && chartRef.current) {
        const curVr = chartRef.current.timeScale().getVisibleLogicalRange();
        barsRef.current = merged;
        setBars(merged);
        updateMainChartBarsInPlaceRef.current?.(merged);
        updateOscChartBarsInPlaceRef.current?.(merged);
        if (fitAllAfterLoad) {
          skipNextEdgeLoadRef.current = true;
          chartRef.current.timeScale().fitContent();
        } else if (curVr) {
          skipNextEdgeLoadRef.current = true;
          chartRef.current.timeScale().setVisibleLogicalRange({
            from: (Number(curVr.from) + prependedCount) as Logical,
            to: (Number(curVr.to) + prependedCount) as Logical,
          });
        }
        setRenderTick((t) => t + 1);
      } else {
        const curVr = chartRef.current?.timeScale().getVisibleLogicalRange();
        if (fitAllAfterLoad) {
          pendingViewportRestoreRef.current = { fitAll: true };
          skipNextEdgeLoadRef.current = true;
        } else if (curVr) {
          pendingViewportRestoreRef.current = {
            from: Number(curVr.from) + prependedCount,
            to: Number(curVr.to) + prependedCount,
          };
        }
        barsRef.current = merged;
        setBars(merged);
        setDataVersion((v) => v + 1);
      }
    } catch {
      // Non-fatal pagination error; allow retry on next pan left
      oldestAttemptedBeforeRef.current = null;
    } finally {
      if (activeSessionKeyRef.current === requestSessionKey) {
        loadingOlderRef.current = false;
        setLoadingOlderHistory(false);
      }
    }
  };

  // 1b. Fetch optional Compare Symbol overlay history + sync external Object Tree selection
  useEffect(() => {
    if (!pane.compareSymbol || pane.compareSymbol === pane.symbol) {
      setCompareBars([]);
      return;
    }
    let cancelled = false;
    apiFetch(`/api/market/history?symbol=${encodeURIComponent(pane.compareSymbol)}&timeframe=${encodeURIComponent(pane.timeframe)}`)
      .then(async (res) => {
        const data = await safeParseJson(res);
        if (!cancelled && res.ok) setCompareBars(data.bars || []);
      })
      .catch(() => {
        if (!cancelled) setCompareBars([]);
      });
    return () => {
      cancelled = true;
    };
  }, [pane.compareSymbol, pane.symbol, pane.timeframe, apiFetch]);

  useEffect(() => {
    if (externalSelectedDrawingId !== undefined) {
      setSelectedDrawingId(externalSelectedDrawingId);
    }
  }, [externalSelectedDrawingId]);

  const selectDrawing = (id: string | null) => {
    setSelectedDrawingId(id);
    if (!id) setAnchorMenuPos(null);
    onSelectedDrawingChange?.(id);
  };

  // Base bars snapshot used to initialize chart cleanly (without tearing down on ticks)
  const initialChartBars = useMemo(() => {
    const sliced =
      replayLimit && replayLimit > 0 && replayLimit < bars.length
        ? bars.slice(0, replayLimit)
        : bars;
    if (sliced.length === 0) return [];
    if (pane.chartType === 'heikin_ashi') return toHeikinAshi(sliced);
    if (pane.chartType === 'renko') return toRenko(sliced);
    if (pane.chartType === 'point_figure') {
      const atr = calcATR(sliced, 14);
      const box = atr.length ? Math.max(atr[atr.length - 1].value * 0.6, sliced[0].close * 0.002) : sliced[0].close * 0.005;
      return sliced.map((b) => ({
        ...b,
        open: Math.floor(b.open / box) * box,
        close: Math.round(b.close / box) * box,
        high: Math.ceil(b.high / box) * box,
        low: Math.floor(b.low / box) * box,
      }));
    }
    return sliced;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion, pane.chartType, replayLimit]);

  // SMC / Zone / Volume Profile metadata
  const overlayDiagnostics = useMemo(() => {
    const activeOverlays = pane.indicators.filter((i) => i.visible && i.placement === 'overlay');
    const volumeProfile = activeOverlays.find((i) => i.id === 'VOLUME_PROFILE')
      ? calcVolumeProfile(activeBars, activeOverlays.find((i) => i.id === 'VOLUME_PROFILE')?.params.bins || 24)
      : [];
    const smc = activeOverlays.some((i) => ['MARKET_STRUCTURE', 'ORDER_BLOCKS', 'FVG', 'SUPPLY_DEMAND'].includes(i.id))
      ? detectMarketStructure(activeBars, 5)
      : { markers: [], zones: [] };
    return { volumeProfile, smc };
  }, [activeBars, pane.indicators]);

  // 2. Build main Lightweight Chart + Overlay Indicators (NO teardown on live ticks!)
  useEffect(() => {
    const container = mainContainerRef.current;
    if (!container || initialChartBars.length === 0) return;

    const oscHeight =
      oscillatorIndicators.length > 0
        ? minimalChrome
          ? Math.min(82, Math.max(58, Math.floor(height * 0.14)))
          : 128
        : 0;
    const measuredViewportH = viewportRef.current?.clientHeight || 0;
    const mainHeight =
      measuredViewportH >= 160 ? measuredViewportH : Math.max(180, height - oscHeight - (minimalChrome ? 62 : 104));

    const gridLineStyle = toLwLineStyle(chartAppearance.gridStyle);

    const chart = createChart(container, {
      width: viewportRef.current?.clientWidth || container.clientWidth || 640,
      height: mainHeight,
      layout: {
        background: { type: ColorType.Solid, color: chartAppearance.background },
        textColor: chartAppearance.textColor,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
        horzLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: chartAppearance.crosshairColor, style: LineStyle.Dashed, labelBackgroundColor: '#1E293B' },
        horzLine: { color: chartAppearance.crosshairColor, style: LineStyle.Dashed, labelBackgroundColor: '#1E293B' },
      },
      rightPriceScale: {
        borderColor: minimalChrome ? 'transparent' : '#1E293B',
        scaleMargins: minimalChrome ? { top: 0.06, bottom: 0.06 } : { top: 0.1, bottom: 0.12 },
        textColor: chartAppearance.textColor,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
      timeScale: {
        borderColor: minimalChrome ? 'transparent' : '#1E293B',
        timeVisible: true,
        secondsVisible: ['1s', '5s', '15s', '30s'].includes(pane.timeframe),
        rightOffset: minimalChrome ? 6 : 8,
        minBarSpacing: 0.08,
        fixLeftEdge: false,
      },
    });
    chartRef.current = chart;

    let mainSeries: ISeriesApi<any>;
    const priceFormat = {
      type: 'price' as const,
      precision: inst.decimals,
      minMove: Math.pow(10, -inst.decimals),
    };

    if (pane.chartType === 'line') {
      mainSeries = chart.addLineSeries({ color: chartAppearance.upColor, lineWidth: 2, priceFormat, lastValueVisible: false });
      mainSeries.setData(initialChartBars.map((b) => ({ time: b.time as Time, value: b.close })));
    } else if (pane.chartType === 'area') {
      mainSeries = chart.addAreaSeries({
        lineColor: chartAppearance.upColor,
        topColor: 'rgba(0, 255, 0, 0.22)',
        bottomColor: 'rgba(0, 255, 0, 0.01)',
        lineWidth: 2,
        priceFormat,
        lastValueVisible: false,
      });
      mainSeries.setData(initialChartBars.map((b) => ({ time: b.time as Time, value: b.close })));
    } else if (pane.chartType === 'baseline') {
      const base = initialChartBars[0]?.open ?? 0;
      mainSeries = chart.addBaselineSeries({
        baseValue: { type: 'price', price: base },
        topLineColor: chartAppearance.upColor,
        topFillColor1: 'rgba(0, 255, 0, 0.22)',
        topFillColor2: 'rgba(0, 255, 0, 0.02)',
        bottomLineColor: chartAppearance.downColor,
        bottomFillColor1: 'rgba(255, 0, 0, 0.02)',
        bottomFillColor2: 'rgba(255, 0, 0, 0.22)',
        priceFormat,
        lastValueVisible: false,
      });
      mainSeries.setData(initialChartBars.map((b) => ({ time: b.time as Time, value: b.close })));
    } else if (pane.chartType === 'bar') {
      mainSeries = chart.addBarSeries({
        upColor: chartAppearance.upColor,
        downColor: chartAppearance.downColor,
        priceFormat,
        lastValueVisible: false,
      });
      mainSeries.setData(initialChartBars.map((b) => ({ ...b, time: b.time as Time })));
    } else if (pane.chartType === 'hollow') {
      mainSeries = chart.addCandlestickSeries({
        upColor: 'rgba(0, 0, 0, 0)',
        downColor: chartAppearance.downColor,
        borderUpColor: chartAppearance.borderUpColor,
        borderDownColor: chartAppearance.borderDownColor,
        wickUpColor: chartAppearance.wickUpColor,
        wickDownColor: chartAppearance.wickDownColor,
        priceFormat,
        lastValueVisible: false,
      });
      mainSeries.setData(initialChartBars.map((b) => ({ ...b, time: b.time as Time })));
    } else {
      mainSeries = chart.addCandlestickSeries({
        upColor: chartAppearance.upColor,
        downColor: chartAppearance.downColor,
        borderVisible: true,
        borderUpColor: chartAppearance.borderUpColor,
        borderDownColor: chartAppearance.borderDownColor,
        wickUpColor: chartAppearance.wickUpColor,
        wickDownColor: chartAppearance.wickDownColor,
        priceFormat,
        lastValueVisible: false,
      });
      mainSeries.setData(initialChartBars.map((b) => ({ ...b, time: b.time as Time })));
    }
    mainSeriesRef.current = mainSeries;

    // Render Overlay Indicators respecting custom Inputs (params + source) and Style (color, secondaryColor, lineWidth, lineStyle)
    const sourceBars = activeBarsRef.current.length > 0 ? activeBarsRef.current : initialChartBars;
    const overlays = pane.indicators.filter((i) => i.visible && i.placement === 'overlay');
    const markers: any[] = [];
    const overlaySeriesUpdaters: Array<(nextSrc: OHLCVBar[]) => void> = [];
    const markerUpdaters: Array<(nextSrc: OHLCVBar[]) => any[]> = [];

    for (const ind of overlays) {
      const lw = (ind.lineWidth || 2) as 1 | 2 | 3 | 4;
      const ls = toLwLineStyle(ind.lineStyle);
      const src = ind.source || 'close';

      const registerLine = (
        computePts: (b: OHLCVBar[]) => { time: number; value: number }[],
        color: string,
        width: 1 | 2 | 3 | 4 = lw,
        style: LineStyle = ls
      ) => {
        const initialPts = computePts(sourceBars);
        const s = chart.addLineSeries({
          color,
          lineWidth: width,
          lineStyle: style,
          priceLineVisible: false,
          lastValueVisible: true,
        });
        if (initialPts.length > 0) {
          s.setData(initialPts.map((p) => ({ time: p.time as Time, value: p.value })));
        }
        overlaySeriesUpdaters.push((nextSrc) => {
          const pts = computePts(nextSrc);
          s.setData(pts.map((p) => ({ time: p.time as Time, value: p.value })));
        });
      };

      switch (ind.id) {
        case 'EMA':
          registerLine((b) => calcEMA(b, ind.params.period || 20, src), ind.color);
          break;
        case 'SMA':
          registerLine((b) => calcSMA(b, ind.params.period || 50, src), ind.color);
          break;
        case 'WMA':
          registerLine((b) => calcWMA(b, ind.params.period || 20, src), ind.color);
          break;
        case 'VWMA':
          registerLine((b) => calcVWMA(b, ind.params.period || 20, src), ind.color);
          break;
        case 'VWAP':
          registerLine((b) => calcVWAP(b, 0), ind.color);
          break;
        case 'ANCHORED_VWAP': {
          const anchorLen = ind.params.anchorOffset || 30;
          registerLine(
            (b) => calcVWAP(b, Math.max(0, b.length - anchorLen)),
            ind.color,
            lw,
            LineStyle.Dashed
          );
          break;
        }
        case 'SUPERTREND':
          registerLine(
            (b) => calcSupertrend(b, ind.params.period || 10, ind.params.multiplier || 3).line,
            ind.color,
            lw,
            ls
          );
          break;
        case 'ICHIMOKU': {
          const t = ind.params.tenkan || 9;
          const k = ind.params.kijun || 26;
          const sLen = ind.params.senkou || 52;
          registerLine((b) => calcIchimoku(b, t, k, sLen).tenkan, ind.color, 1);
          registerLine((b) => calcIchimoku(b, t, k, sLen).kijun, ind.secondaryColor || '#F59E0B', 1);
          registerLine((b) => calcIchimoku(b, t, k, sLen).senkouA, 'rgba(0,255,0,0.75)', 1, LineStyle.Dotted);
          registerLine((b) => calcIchimoku(b, t, k, sLen).senkouB, 'rgba(255,0,0,0.75)', 1, LineStyle.Dotted);
          break;
        }
        case 'PSAR':
          registerLine(
            (b) => calcParabolicSAR(b, ind.params.step || 0.02, ind.params.max || 0.2),
            ind.color,
            1,
            LineStyle.Dotted
          );
          break;
        case 'BB': {
          const p = ind.params.period || 20;
          const sd = ind.params.stdDev || 2;
          registerLine((b) => calcBollingerBands(b, p, sd, src).upper, ind.color, lw, ls);
          registerLine((b) => calcBollingerBands(b, p, sd, src).basis, ind.secondaryColor || '#94A3B8', 1, LineStyle.Dashed);
          registerLine((b) => calcBollingerBands(b, p, sd, src).lower, ind.color, lw, ls);
          break;
        }
        case 'KELTNER': {
          const p = ind.params.period || 20;
          const m = ind.params.multiplier || 2;
          registerLine((b) => calcKeltnerChannels(b, p, m, src).upper, ind.color, lw, ls);
          registerLine((b) => calcKeltnerChannels(b, p, m, src).basis, ind.secondaryColor || '#94A3B8', 1, LineStyle.Dashed);
          registerLine((b) => calcKeltnerChannels(b, p, m, src).lower, ind.color, lw, ls);
          break;
        }
        case 'DONCHIAN': {
          const p = ind.params.period || 20;
          registerLine((b) => calcDonchianChannels(b, p).upper, ind.color, lw, ls);
          registerLine((b) => calcDonchianChannels(b, p).basis, '#64748B', 1, LineStyle.Dotted);
          registerLine((b) => calcDonchianChannels(b, p).lower, ind.color, lw, ls);
          break;
        }
        case 'PIVOTS': {
          const piv = calcPivotPoints(sourceBars, ind.params.lookback || 24);
          if (piv) {
            mainSeries.createPriceLine({ price: piv.P, color: ind.color, lineWidth: 1, lineStyle: LineStyle.Dashed, title: 'P' });
            mainSeries.createPriceLine({ price: piv.R1, color: '#EF4444', lineWidth: 1, lineStyle: LineStyle.Dotted, title: 'R1' });
            mainSeries.createPriceLine({ price: piv.R2, color: '#EF4444', lineWidth: 1, lineStyle: LineStyle.Dotted, title: 'R2' });
            mainSeries.createPriceLine({ price: piv.S1, color: '#059669', lineWidth: 1, lineStyle: LineStyle.Dotted, title: 'S1' });
            mainSeries.createPriceLine({ price: piv.S2, color: '#059669', lineWidth: 1, lineStyle: LineStyle.Dotted, title: 'S2' });
          }
          break;
        }
        case 'FIB_RETRACEMENT': {
          const fib = calcFibonacciLevels(sourceBars, ind.params.lookback || 60);
          if (fib) {
            for (const lvl of fib.retracements) {
              mainSeries.createPriceLine({
                price: lvl.price,
                color: lvl.ratio === 0.618 || lvl.ratio === 0.5 ? '#D4AF37' : '#64748B',
                lineWidth: 1,
                lineStyle: LineStyle.Dashed,
                title: `Fib ${lvl.ratio}`,
              });
            }
          }
          break;
        }
        case 'FIB_EXTENSION': {
          const fib = calcFibonacciLevels(sourceBars, ind.params.lookback || 60);
          if (fib) {
            for (const lvl of fib.extensions) {
              mainSeries.createPriceLine({
                price: lvl.price,
                color: ind.color,
                lineWidth: 1,
                lineStyle: LineStyle.Dashed,
                title: `Ext ${lvl.ratio}`,
              });
            }
          }
          break;
        }
        case 'SUPPORT_RESISTANCE': {
          const lvls = detectSupportResistance(sourceBars, ind.params.lookback || 80);
          lvls.forEach((p, idx) => {
            mainSeries.createPriceLine({
              price: p,
              color: ind.color,
              lineWidth: 1,
              lineStyle: ls,
              title: `S/R ${idx + 1}`,
            });
          });
          break;
        }
        case 'LIQUIDITY_ZONES': {
          const slice = sourceBars.slice(-60);
          if (slice.length > 5) {
            const hi = Math.max(...slice.map((b) => b.high));
            const lo = Math.min(...slice.map((b) => b.low));
            mainSeries.createPriceLine({ price: hi, color: ind.color, lineWidth: 1, lineStyle: LineStyle.Dashed, title: 'BSL' });
            mainSeries.createPriceLine({ price: lo, color: ind.color, lineWidth: 1, lineStyle: LineStyle.Dashed, title: 'SSL' });
          }
          break;
        }
        case 'MARKET_STRUCTURE': {
          const pivotLen = ind.params.pivotLen || 5;
          const smc = detectMarketStructure(sourceBars, pivotLen);
          markers.push(...smc.markers);
          markerUpdaters.push((b) => detectMarketStructure(b, pivotLen).markers);
          break;
        }
        default:
          break;
      }
    }

    if (markers.length > 0 && typeof mainSeries.setMarkers === 'function') {
      mainSeries.setMarkers(
        markers
          .sort((a, b) => a.time - b.time)
          .map((m) => ({ ...m, time: m.time as Time }))
      );
    }

    updateMainChartBarsInPlaceRef.current = (merged: OHLCVBar[]) => {
      const nextSeriesBars = pane.chartType === 'heikin_ashi' ? toHeikinAshi(merged) : merged;
      if (pane.chartType === 'line' || pane.chartType === 'area' || pane.chartType === 'baseline') {
        mainSeries.setData(nextSeriesBars.map((b) => ({ time: b.time as Time, value: b.close })));
      } else {
        mainSeries.setData(nextSeriesBars.map((b) => ({ ...b, time: b.time as Time })));
      }
      for (const updateOverlay of overlaySeriesUpdaters) {
        updateOverlay(merged);
      }
      if (markerUpdaters.length > 0 && typeof mainSeries.setMarkers === 'function') {
        const nextMarkers = markerUpdaters.flatMap((fn) => fn(merged));
        mainSeries.setMarkers(
          nextMarkers
            .sort((a, b) => a.time - b.time)
            .map((m) => ({ ...m, time: m.time as Time }))
        );
      }
    };

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoveredBar(null);
        return;
      }
      const match = activeBarsRef.current.find((b) => b.time === Number(param.time));
      setHoveredBar(match || null);
    });

    let isMounted = true;
    let rafId1 = 0;
    let rafId2 = 0;

    const recordViewportSnapshot = () => {
      if (!isMounted || !chartRef.current) return;
      const vr = chart.timeScale().getVisibleLogicalRange();
      const curBars = activeBarsRef.current;
      if (vr && curBars.length > 0) {
        const tfSec = timeframeToSeconds(currentTimeframeRef.current);
        lastTimeframeViewRef.current = {
          symbol: pane.symbol,
          fromTime: logicalToUnixTime(Number(vr.from), curBars, tfSec),
          toTime: logicalToUnixTime(Number(vr.to), curBars, tfSec),
          atLiveEdge: Number(vr.to) >= curBars.length - 2.5,
        };
      }
    };

    const syncOverlays = (persistView = false) => {
      if (!isMounted) return;
      if (persistView) recordViewportSnapshot();
      const vr = chart.timeScale().getVisibleLogicalRange();
      if (vr && oscChartRef.current && !isSyncingScaleRef.current) {
        const targetFrom = Number(vr.from) - oscOffsetRef.current;
        const targetTo = Number(vr.to) - oscOffsetRef.current;
        const curOsc = oscChartRef.current.timeScale().getVisibleLogicalRange();
        const needsSync =
          !curOsc ||
          Math.abs(Number(curOsc.from) - targetFrom) > 0.05 ||
          Math.abs(Number(curOsc.to) - targetTo) > 0.05;
        if (needsSync) {
          isSyncingScaleRef.current = true;
          try {
            oscChartRef.current.timeScale().setVisibleLogicalRange({
              from: targetFrom as Logical,
              to: targetTo as Logical,
            });
          } catch {
            // Ignore sync before oscillator series is ready
          } finally {
            isSyncingScaleRef.current = false;
          }
        }
      }
      setRenderTick((t) => t + 1);
      const latest = activeBarsRef.current[activeBarsRef.current.length - 1];
      if (latest && mainSeriesRef.current) {
        const y = mainSeriesRef.current.priceToCoordinate(latest.close);
        setLivePriceY(y !== null ? y : null);
      }
    };

    const pendingRestore = pendingViewportRestoreRef.current;
    if (pendingRestore) {
      pendingViewportRestoreRef.current = null;
      if (pendingRestore.fitAll) {
        chart.timeScale().fitContent();
      } else if (
        typeof pendingRestore.from === 'number' &&
        typeof pendingRestore.to === 'number'
      ) {
        chart.timeScale().setVisibleLogicalRange({
          from: pendingRestore.from as Logical,
          to: pendingRestore.to as Logical,
        });
      }
    } else {
      // Preserve visible TradingView date/price window when switching timeframes
      const initialRange = computeCrossTimeframeViewportRange(
        initialChartBars,
        timeframeToSeconds(pane.timeframe),
        lastTimeframeViewRef.current,
        pane.symbol
      );
      chart.timeScale().setVisibleLogicalRange({
        from: initialRange.from as Logical,
        to: initialRange.to as Logical,
      });
    }

    chart.timeScale().subscribeVisibleLogicalRangeChange((vr) => {
      syncOverlays(true);
      if (skipNextEdgeLoadRef.current) {
        skipNextEdgeLoadRef.current = false;
        return;
      }
      if (
        vr &&
        Number(vr.from) <= 180 &&
        hasMoreHistoryRef.current &&
        !loadingOlderRef.current &&
        !replayEndTime
      ) {
        void loadOlderHistory(false);
      }
    });
    if (typeof chart.timeScale().subscribeSizeChange === 'function') {
      chart.timeScale().subscribeSizeChange(() => syncOverlays(false));
    }

    const handleResize = () => {
      const vp = viewportRef.current;
      const mc = mainContainerRef.current;
      if (!mc) return;
      const w = Math.max(180, Math.floor(vp?.clientWidth || mc.clientWidth || 0));
      const h = Math.max(180, Math.floor(vp?.clientHeight || mainHeight));
      if (w > 0 && h > 0) {
        chart.applyOptions({ width: w, height: h });
        setCanvasDims((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        syncOverlays(false);
      }
    };
    const initW = Math.max(180, Math.floor(viewportRef.current?.clientWidth || container.clientWidth || 900));
    const initH = Math.max(180, Math.floor(viewportRef.current?.clientHeight || mainHeight));
    setCanvasDims({ width: initW, height: initH });
    const ro = new ResizeObserver(handleResize);
    if (viewportRef.current) ro.observe(viewportRef.current);
    else if (mainContainerRef.current) ro.observe(mainContainerRef.current);
    window.addEventListener('resize', handleResize);

    syncOverlays(false);
    rafId1 = requestAnimationFrame(() => {
      syncOverlays(false);
      rafId2 = requestAnimationFrame(() => syncOverlays(true));
    });
    const settleTimer = window.setTimeout(() => syncOverlays(true), 70);

    return () => {
      isMounted = false;
      updateMainChartBarsInPlaceRef.current = null;
      cancelAnimationFrame(rafId1);
      cancelAnimationFrame(rafId2);
      window.clearTimeout(settleTimer);
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      compareSeriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialChartBars, pane.chartType, pane.indicators, pane.timeframe, inst.decimals, oscillatorIndicators.length]);

  useEffect(() => {
    const gridLineStyle = toLwLineStyle(chartAppearance.gridStyle);
    const borderCol = minimalChrome ? 'transparent' : '#1E293B';
    chartRef.current?.applyOptions({
      grid: {
        vertLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
        horzLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
      },
      rightPriceScale: {
        borderColor: borderCol,
        scaleMargins: minimalChrome ? { top: 0.06, bottom: 0.06 } : { top: 0.1, bottom: 0.12 },
      },
      timeScale: {
        borderColor: borderCol,
        rightOffset: minimalChrome ? 6 : 8,
      },
    });
    oscChartRef.current?.applyOptions({
      grid: {
        vertLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
        horzLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
      },
      rightPriceScale: { borderColor: borderCol },
      timeScale: { borderColor: borderCol, rightOffset: minimalChrome ? 6 : 8 },
    });
  }, [minimalChrome, chartAppearance.gridColor, chartAppearance.gridStyle]);

  // 2b. Attach / Update Compare Symbol Overlay Series without tearing down main chart
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    if (compareSeriesRef.current) {
      try {
        chart.removeSeries(compareSeriesRef.current);
      } catch {
        // Ignore if chart already destroyed
      }
      compareSeriesRef.current = null;
    }
    if (!pane.compareSymbol || compareBars.length === 0) {
      chart.priceScale('left').applyOptions({ visible: false });
      return;
    }
    const maxTime = activeBars[activeBars.length - 1]?.time ?? Infinity;
    const filteredCompare =
      replayLimit && replayLimit > 0
        ? compareBars.filter((b) => b.time <= maxTime)
        : compareBars;
    if (filteredCompare.length === 0) return;

    chart.priceScale('left').applyOptions({
      visible: true,
      borderColor: '#1E293B',
      textColor: '#A855F7',
    });
    const series = chart.addLineSeries({
      priceScaleId: 'left',
      color: '#A855F7',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
      title: pane.compareSymbol,
    });
    series.setData(filteredCompare.map((b) => ({ time: b.time as Time, value: b.close })));
    compareSeriesRef.current = series;
  }, [pane.compareSymbol, compareBars, replayLimit, activeBars, initialChartBars]);

  // Reset View Trigger (Alt+R / Context menu)
  useEffect(() => {
    if (resetViewTrigger > 0 && chartRef.current) {
      chartRef.current.timeScale().fitContent();
      setAutoScale(true);
      setRenderTick((t) => t + 1);
    }
  }, [resetViewTrigger]);

  // 3. Apply chart appearance colors dynamically WITHOUT rebuilding chart or resetting zoom!
  useEffect(() => {
    const chart = chartRef.current;
    const series = mainSeriesRef.current;
    if (!chart || !series) return;

    const gridLineStyle = toLwLineStyle(chartAppearance.gridStyle);
    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: chartAppearance.background },
        textColor: chartAppearance.textColor,
      },
      grid: {
        vertLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
        horzLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
      },
      crosshair: {
        vertLine: { color: chartAppearance.crosshairColor },
        horzLine: { color: chartAppearance.crosshairColor },
      },
      rightPriceScale: {
        textColor: chartAppearance.textColor,
      },
    });

    if (pane.chartType === 'candlestick' || pane.chartType === 'heikin_ashi' || pane.chartType === 'renko' || pane.chartType === 'point_figure') {
      series.applyOptions({
        upColor: chartAppearance.upColor,
        downColor: chartAppearance.downColor,
        borderUpColor: chartAppearance.borderUpColor,
        borderDownColor: chartAppearance.borderDownColor,
        wickUpColor: chartAppearance.wickUpColor,
        wickDownColor: chartAppearance.wickDownColor,
      });
    } else if (pane.chartType === 'hollow') {
      series.applyOptions({
        downColor: chartAppearance.downColor,
        borderUpColor: chartAppearance.borderUpColor,
        borderDownColor: chartAppearance.borderDownColor,
        wickUpColor: chartAppearance.wickUpColor,
        wickDownColor: chartAppearance.wickDownColor,
      });
    } else if (pane.chartType === 'bar') {
      series.applyOptions({
        upColor: chartAppearance.upColor,
        downColor: chartAppearance.downColor,
      });
    } else if (pane.chartType === 'line' || pane.chartType === 'area') {
      series.applyOptions({
        color: chartAppearance.upColor,
        lineColor: chartAppearance.upColor,
      });
    }
  }, [chartAppearance, pane.chartType, minimalChrome]);

  // Apply %, log, auto scale mode toggles cleanly
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const mode =
      scaleMode === 'log'
        ? PriceScaleMode.Logarithmic
        : scaleMode === 'percent'
        ? PriceScaleMode.Percentage
        : PriceScaleMode.Normal;
    chart.priceScale('right').applyOptions({
      mode,
      autoScale,
    });
    setRenderTick((t) => t + 1);
  }, [scaleMode, autoScale]);

  // 4. Smooth In-Place Live WebSocket Bar Ticking (updates last candle or rolls over timeframe bucket!)
  useEffect(() => {
    if (replayLimit && replayLimit > 0) return; // pause live ticks during replay mode
    if (!liveQuote || !liveQuote.price || barsRef.current.length === 0) return;

    const nextPrice = liveQuote.price;
    const prevBars = barsRef.current;
    const last = prevBars[prevBars.length - 1];
    const currentBucket = getBarBucketTime(Math.floor(Date.now() / 1000), pane.timeframe);

    if (currentBucket <= last.time && nextPrice === last.close) {
      return;
    }

    let updatedBar: OHLCVBar;
    let nextBars: OHLCVBar[];

    if (currentBucket > last.time && pane.chartType !== 'renko') {
      updatedBar = {
        time: currentBucket,
        open: last.close,
        high: Math.max(last.close, nextPrice),
        low: Math.min(last.close, nextPrice),
        close: nextPrice,
        volume: 0,
      };
      nextBars = [...prevBars, updatedBar];
    } else {
      updatedBar = {
        ...last,
        close: nextPrice,
        high: Math.max(last.high, nextPrice),
        low: Math.min(last.low, nextPrice),
      };
      nextBars = [...prevBars.slice(0, -1), updatedBar];
    }

    barsRef.current = nextBars;
    setBars(nextBars);

    if (mainSeriesRef.current && pane.chartType !== 'renko' && pane.chartType !== 'point_figure') {
      try {
        if (pane.chartType === 'heikin_ashi') {
          const haPrev = nextBars.length >= 2 ? toHeikinAshi(nextBars.slice(-3)) : toHeikinAshi(nextBars);
          const haLast = haPrev[haPrev.length - 1];
          if (haLast) {
            mainSeriesRef.current.update({ ...haLast, time: haLast.time as Time });
          }
        } else if (pane.chartType === 'line' || pane.chartType === 'area' || pane.chartType === 'baseline') {
          mainSeriesRef.current.update({ time: updatedBar.time as Time, value: updatedBar.close });
        } else {
          mainSeriesRef.current.update({ ...updatedBar, time: updatedBar.time as Time });
        }
        const y = mainSeriesRef.current.priceToCoordinate(updatedBar.close);
        setLivePriceY(y !== null ? y : null);
        setRenderTick((t) => t + 1);
      } catch {
        // Ignore out-of-order edge timestamps during bucket switch
      }
    }
  }, [liveQuote?.price, liveQuote?.lastUpdated, pane.timeframe, pane.chartType, dataVersion, replayLimit]);

  // 5. Imperative Zoom helper from left toolbar
  const zoomChart = (factor: number) => {
    const chart = chartRef.current;
    if (!chart) return;
    const range = chart.timeScale().getVisibleLogicalRange();
    if (!range) return;
    const curLen = activeBarsRef.current.length;
    const span = range.to - range.from;
    const newSpan = Math.max(8, span * factor);
    const isAtLiveEdge = curLen > 0 && range.to >= curLen - 3;
    const newTo = isAtLiveEdge ? range.to : (range.from + range.to) / 2 + newSpan / 2;
    const newFrom = newTo - newSpan;
    if (factor > 1 && newFrom <= 180 && hasMoreHistoryRef.current && !loadingOlderRef.current) {
      void loadOlderHistory(false);
    }
    chart.timeScale().setVisibleLogicalRange({
      from: newFrom as Logical,
      to: newTo as Logical,
    });
    setRenderTick((t) => t + 1);
  };

  useEffect(() => {
    if (zoomTrigger > 0) {
      zoomChart(0.68);
    }
  }, [zoomTrigger]);

  // Smooth mouse-wheel zoom forwarding over drawings, indicators, HUDs, and oscillator headers
  useEffect(() => {
    const pairs: Array<{ wrapper: HTMLElement | null; chartEl: HTMLElement | null }> = [
      { wrapper: viewportRef.current, chartEl: mainContainerRef.current },
      { wrapper: oscWrapperRef.current, chartEl: oscContainerRef.current },
    ];
    const cleanups: Array<() => void> = [];

    for (const { wrapper, chartEl } of pairs) {
      if (!wrapper || !chartEl) continue;
      const onWheel = (e: WheelEvent) => {
        const targetEl = e.target instanceof HTMLElement ? e.target : null;
        const tag = targetEl?.tagName ?? '';
        const isFormControl = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
        const insideChart = e.target instanceof Node && chartEl.contains(e.target);
        if (!shouldForwardWheelEvent(insideChart, isFormControl)) return;

        const underlying = pickUnderlyingChartTarget(
          document.elementsFromPoint(e.clientX, e.clientY),
          chartEl
        );
        if (!underlying) return;

        e.preventDefault();
        underlying.dispatchEvent(new WheelEvent('wheel', buildForwardedWheelInit(e)));
      };
      wrapper.addEventListener('wheel', onWheel, { passive: false });
      cleanups.push(() => wrapper.removeEventListener('wheel', onWheel));
    }

    return () => {
      for (const fn of cleanups) fn();
    };
  }, [oscillatorIndicators.length, loading]);

  const startPanForward = (
    e: React.MouseEvent,
    targetContainer: HTMLElement | null,
    onShortClick?: () => void
  ) => {
    if (!targetContainer) return;
    if (e.button !== 0 && e.button !== 1) return;
    if (e.button === 1) e.preventDefault();
    panForwardRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      screenX: e.screenX,
      screenY: e.screenY,
      button: e.button,
      container: targetContainer,
      active: false,
      onShortClick,
    };
  };

  useEffect(() => {
    const onWinMouseMove = (ev: MouseEvent) => {
      const pf = panForwardRef.current;
      if (!pf || pf.active) return;
      if (!hasExceededDragThreshold({ x: pf.startX, y: pf.startY }, { x: ev.clientX, y: ev.clientY }, 4)) {
        return;
      }
      pf.active = true;
      suppressHudClickRef.current = true;
      suppressNextSvgClickRef.current = true;
      canvasDownPxRef.current = null;
      const underlying = pickUnderlyingChartTarget(
        document.elementsFromPoint(pf.startX, pf.startY),
        pf.container
      );
      if (!underlying) {
        panForwardRef.current = null;
        return;
      }
      underlying.dispatchEvent(
        new MouseEvent('mousedown', {
          bubbles: true,
          cancelable: true,
          view: window,
          detail: 1,
          button: 0,
          buttons: 1,
          clientX: pf.startX,
          clientY: pf.startY,
          screenX: pf.screenX,
          screenY: pf.screenY,
        })
      );
      document.documentElement.dispatchEvent(
        new MouseEvent('mousemove', {
          bubbles: true,
          cancelable: true,
          view: window,
          button: 0,
          buttons: 1,
          clientX: ev.clientX,
          clientY: ev.clientY,
          screenX: ev.screenX,
          screenY: ev.screenY,
        })
      );
    };

    const onWinMouseUp = (ev: MouseEvent) => {
      const pf = panForwardRef.current;
      if (!pf) return;
      panForwardRef.current = null;
      if (pf.active) {
        if (pf.button !== 0) {
          document.documentElement.dispatchEvent(
            new MouseEvent('mouseup', {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0,
              buttons: 0,
              clientX: ev.clientX,
              clientY: ev.clientY,
              screenX: ev.screenX,
              screenY: ev.screenY,
            })
          );
        }
        window.setTimeout(() => {
          suppressHudClickRef.current = false;
          suppressNextSvgClickRef.current = false;
        }, 80);
      } else {
        suppressNextSvgClickRef.current = false;
        pf.onShortClick?.();
      }
    };

    const onWinBlur = () => {
      if (panForwardRef.current?.active) {
        document.documentElement.dispatchEvent(
          new MouseEvent('mouseup', {
            bubbles: true,
            cancelable: true,
            view: window,
            button: 0,
            buttons: 0,
          })
        );
      }
      panForwardRef.current = null;
      suppressHudClickRef.current = false;
    };

    window.addEventListener('mousemove', onWinMouseMove);
    window.addEventListener('mouseup', onWinMouseUp);
    window.addEventListener('blur', onWinBlur);
    return () => {
      window.removeEventListener('mousemove', onWinMouseMove);
      window.removeEventListener('mouseup', onWinMouseUp);
      window.removeEventListener('blur', onWinBlur);
    };
  }, []);

  // 6. Build Oscillator Sub-Pane Chart
  useEffect(() => {
    const container = oscContainerRef.current;
    if (!container || oscillatorIndicators.length === 0 || initialChartBars.length === 0) return;

    const sourceBars = activeBarsRef.current.length > 0 ? activeBarsRef.current : initialChartBars;
    const gridLineStyle = toLwLineStyle(chartAppearance.gridStyle);

    const oscChartH = minimalChrome
      ? Math.max(52, Math.min(76, Math.floor(height * 0.14) - 6))
      : 122;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: oscChartH,
      layout: {
        background: { type: ColorType.Solid, color: chartAppearance.background },
        textColor: chartAppearance.textColor,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 10,
      },
      grid: {
        vertLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
        horzLines: { color: chartAppearance.gridColor, style: gridLineStyle, visible: !minimalChrome },
      },
      rightPriceScale: {
        borderColor: minimalChrome ? 'transparent' : '#1E293B',
        textColor: chartAppearance.textColor,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
      timeScale: {
        borderColor: minimalChrome ? 'transparent' : '#1E293B',
        timeVisible: true,
        rightOffset: minimalChrome ? 6 : 8,
        minBarSpacing: 0.08,
        fixLeftEdge: false,
      },
    });
    oscChartRef.current = chart;

    const primary = oscillatorIndicators[0];
    const src = primary.source || 'close';
    const lw = (primary.lineWidth || 2) as 1 | 2 | 3 | 4;
    const ls = toLwLineStyle(primary.lineStyle);
    const oscSeriesUpdaters: Array<(b: OHLCVBar[]) => number | undefined> = [];

    const registerOscLine = (
      computePts: (b: OHLCVBar[]) => { time: number; value: number }[],
      color: string
    ) => {
      const s = chart.addLineSeries({ color, lineWidth: lw, lineStyle: ls });
      const initialPts = computePts(sourceBars);
      if (initialPts.length > 0) {
        s.setData(initialPts.map((p) => ({ time: p.time as Time, value: p.value })));
      }
      oscSeriesUpdaters.push((b) => {
        const pts = computePts(b);
        if (pts.length > 0) {
          s.setData(pts.map((p) => ({ time: p.time as Time, value: p.value })));
          return pts[0].time;
        }
        return undefined;
      });
      return s;
    };

    switch (primary.id) {
      case 'RSI': {
        const p = primary.params.period || 14;
        const s = registerOscLine((b) => calcRSI(b, p, src), primary.color);
        s.createPriceLine({ price: 70, color: '#EF4444', lineWidth: 1, lineStyle: LineStyle.Dashed, title: 'OB' });
        s.createPriceLine({ price: 30, color: '#059669', lineWidth: 1, lineStyle: LineStyle.Dashed, title: 'OS' });
        break;
      }
      case 'MACD': {
        const f = primary.params.fast || 12;
        const sl = primary.params.slow || 26;
        const sig = primary.params.signal || 9;
        const initM = calcMACD(sourceBars, f, sl, sig, src);
        const hist = chart.addHistogramSeries({});
        hist.setData(initM.histogram.map((h) => ({ time: h.time as Time, value: h.value, color: h.color })));
        oscSeriesUpdaters.push((b) => {
          const m = calcMACD(b, f, sl, sig, src);
          hist.setData(m.histogram.map((h) => ({ time: h.time as Time, value: h.value, color: h.color })));
          return m.histogram[0]?.time;
        });
        registerOscLine((b) => calcMACD(b, f, sl, sig, src).macdLine, primary.color);
        registerOscLine((b) => calcMACD(b, f, sl, sig, src).signalLine, primary.secondaryColor || '#F59E0B');
        break;
      }
      case 'STOCH': {
        const k = primary.params.k || 14;
        const d = primary.params.d || 3;
        registerOscLine((b) => calcStochastic(b, k, d).kLine, primary.color);
        registerOscLine((b) => calcStochastic(b, k, d).dLine, primary.secondaryColor || '#F59E0B');
        break;
      }
      case 'STOCH_RSI': {
        const p = primary.params.period || 14;
        registerOscLine((b) => calcStochRSI(b, p), primary.color);
        break;
      }
      case 'CCI': {
        const p = primary.params.period || 20;
        registerOscLine((b) => calcCCI(b, p), primary.color);
        break;
      }
      case 'ROC': {
        const p = primary.params.period || 12;
        registerOscLine((b) => calcROC(b, p, src), primary.color);
        break;
      }
      case 'WILLIAMS_R': {
        const p = primary.params.period || 14;
        registerOscLine((b) => calcWilliamsR(b, p), primary.color);
        break;
      }
      case 'MOMENTUM': {
        const p = primary.params.period || 10;
        registerOscLine((b) => calcMomentum(b, p, src), primary.color);
        break;
      }
      case 'ADX': {
        const p = primary.params.period || 14;
        registerOscLine((b) => calcADX(b, p).adx, primary.color);
        registerOscLine((b) => calcADX(b, p).plusDI, '#00FF00');
        registerOscLine((b) => calcADX(b, p).minusDI, '#FF0000');
        break;
      }
      case 'AROON': {
        const p = primary.params.period || 14;
        registerOscLine((b) => calcAroon(b, p).up, '#00FF00');
        registerOscLine((b) => calcAroon(b, p).down, '#FF0000');
        break;
      }
      case 'ATR': {
        const p = primary.params.period || 14;
        registerOscLine((b) => calcATR(b, p), primary.color);
        break;
      }
      case 'STDDEV': {
        const p = primary.params.period || 20;
        registerOscLine((b) => calcStdDev(b, p, src), primary.color);
        break;
      }
      case 'OBV':
        registerOscLine((b) => calcOBV(b), primary.color);
        break;
      case 'MFI': {
        const p = primary.params.period || 14;
        registerOscLine((b) => calcMFI(b, p), primary.color);
        break;
      }
      case 'CMF': {
        const p = primary.params.period || 20;
        registerOscLine((b) => calcCMF(b, p), primary.color);
        break;
      }
      case 'VOLUME': {
        const hist = chart.addHistogramSeries({});
        const mapVol = (barsList: OHLCVBar[]) =>
          barsList.map((b) => ({
            time: b.time as Time,
            value: b.volume,
            color: b.close >= b.open ? 'rgba(0,255,0,0.55)' : 'rgba(255,0,0,0.55)',
          }));
        hist.setData(mapVol(sourceBars));
        oscSeriesUpdaters.push((barsList) => {
          hist.setData(mapVol(barsList));
          return barsList[0]?.time;
        });
        break;
      }
    }

    const recalcOscOffset = (barsList: OHLCVBar[], firstTimes: Array<number | undefined>) => {
      const valid = firstTimes.filter((t): t is number => typeof t === 'number' && Number.isFinite(t));
      if (valid.length === 0) {
        oscOffsetRef.current = 0;
        return;
      }
      const firstOscTime = Math.min(...valid);
      const idx = barsList.findIndex((b) => b.time >= firstOscTime);
      oscOffsetRef.current = idx >= 0 ? idx : 0;
    };

    // Initial offset calculation by invoking lightweight first-bar reads on primary series
    recalcOscOffset(
      sourceBars,
      oscSeriesUpdaters.map((fn) => fn(sourceBars))
    );

    updateOscChartBarsInPlaceRef.current = (merged: OHLCVBar[]) => {
      const firstTimes = oscSeriesUpdaters.map((fn) => fn(merged));
      recalcOscOffset(merged, firstTimes);
    };

    const syncOscFromMain = () => {
      const mainVr = chartRef.current?.timeScale().getVisibleLogicalRange();
      if (!mainVr) {
        chart.timeScale().fitContent();
        return;
      }
      isSyncingScaleRef.current = true;
      try {
        chart.timeScale().setVisibleLogicalRange({
          from: (Number(mainVr.from) - oscOffsetRef.current) as Logical,
          to: (Number(mainVr.to) - oscOffsetRef.current) as Logical,
        });
      } finally {
        isSyncingScaleRef.current = false;
      }
    };

    chart.timeScale().subscribeVisibleLogicalRangeChange((oscVr) => {
      if (!oscVr || isSyncingScaleRef.current || !chartRef.current) return;
      const targetMainFrom = Number(oscVr.from) + oscOffsetRef.current;
      const targetMainTo = Number(oscVr.to) + oscOffsetRef.current;
      const curMain = chartRef.current.timeScale().getVisibleLogicalRange();
      if (
        curMain &&
        Math.abs(Number(curMain.from) - targetMainFrom) <= 0.05 &&
        Math.abs(Number(curMain.to) - targetMainTo) <= 0.05
      ) {
        return;
      }
      isSyncingScaleRef.current = true;
      try {
        chartRef.current.timeScale().setVisibleLogicalRange({
          from: targetMainFrom as Logical,
          to: targetMainTo as Logical,
        });
      } finally {
        isSyncingScaleRef.current = false;
      }
    });

    const handleResize = () => {
      if (oscContainerRef.current && oscContainerRef.current.clientWidth > 0) {
        chart.applyOptions({ width: oscContainerRef.current.clientWidth });
      }
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);
    window.addEventListener('resize', handleResize);
    syncOscFromMain();

    return () => {
      updateOscChartBarsInPlaceRef.current = null;
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
      chart.remove();
      oscChartRef.current = null;
      oscOffsetRef.current = 0;
    };
  }, [initialChartBars, oscillatorIndicators, chartAppearance, isExpanded]);

  // 7. Drawing Tool Pointer Interactions (TradingView Selection, Drag, Resize, Shift-Snap, Ctrl-Clone, Weak/Strong Magnet)
  const resolvePointerPoint = (
    clientX: number,
    clientY: number,
    el: Element,
    opts?: { ctrlKey?: boolean; shiftAnchorPx?: ScreenPoint | null }
  ): DrawingPoint | null => {
    const chart = chartRef.current;
    const series = mainSeriesRef.current;
    if (!chart || !series) return null;

    const targetEl = mainContainerRef.current || el;
    const rect = targetEl.getBoundingClientRect();
    let x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    let y = Math.max(1, Math.min(Math.max(2, rect.height - 1), clientY - rect.top));

    if (opts?.shiftAnchorPx) {
      const snapped = snapScreenPointShift(opts.shiftAnchorPx, { x, y });
      x = Math.max(0, Math.min(rect.width, snapped.x));
      y = Math.max(1, Math.min(Math.max(2, rect.height - 1), snapped.y));
    }

    const priceRaw = series.coordinateToPrice(y);
    if (priceRaw === null || !Number.isFinite(Number(priceRaw))) return null;

    const tfSec = timeframeToSeconds(pane.timeframe);
    const barSlice = activeBarsRef.current;
    const ts = chart.timeScale();
    const plotWidth = Math.max(1, ts.width() || rect.width - 68);
    const timeRaw = ts.coordinateToTime(x);
    let tNum: number;

    if (timeRaw !== null && Number.isFinite(Number(timeRaw))) {
      tNum = Number(timeRaw);
    } else {
      let logical = ts.coordinateToLogical(x) as number | null;
      if (logical === null || !Number.isFinite(logical)) {
        const vr = ts.getVisibleLogicalRange();
        if (vr && plotWidth > 0) {
          logical = vr.from + (Math.min(x, plotWidth) / plotWidth) * (vr.to - vr.from);
        } else {
          logical = barSlice.length > 0 ? barSlice.length - 1 : 0;
        }
      }
      tNum = logicalToUnixTime(logical, barSlice, tfSec);
    }

    let priceNum = Number(priceRaw);
    const effectiveMagnet: MagnetMode = opts?.ctrlKey
      ? magnetMode === 'off'
        ? 'weak'
        : 'off'
      : magnetMode;

    if (effectiveMagnet !== 'off') {
      const nearestBar = findNearestBar(barSlice, tNum, tfSec * 1.2);
      priceNum = resolveMagnetSnap(priceNum, nearestBar, effectiveMagnet, y, (p) => {
        const c = series.priceToCoordinate(p);
        return c !== null ? Number(c) : null;
      });
    }
    return { time: tNum, price: Number(priceNum.toFixed(inst.decimals)) };
  };

  const commitNewDrawing = (tool: DrawingToolType, pts: DrawingPoint[], customText?: string) => {
    const isFib = tool === 'fibonacci' || tool === 'fib_extension';
    const newDrawing: DrawingObject = {
      id: `drw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      symbol: pane.symbol,
      type: tool,
      points: pts,
      color: getDefaultColorForTool(tool),
      strokeWidth: tool === 'highlighter' ? 4 : isFib ? 1 : 2,
      lineStyle: 'solid',
      fillOpacity: 0.18,
      showPriceLabels: true,
      showStats: true,
      text: customText,
      ...(isFib
        ? {
            fibConfigs: DEFAULT_TRADINGVIEW_FIB_SLOTS.map((s) => ({ ...s })),
            fibTrendLineVisible: true,
            fibTrendLineColor: '#787B86',
            fibTrendLineStyle: 'dashed',
            fibShowBackground: true,
            fibBgOpacity: 0.12,
          }
        : {}),
      createdAt: new Date().toISOString(),
    };
    saveDrawings([...drawings, newDrawing]);
    selectDrawing(newDrawing.id);
    const anchorPx = projectPoint(pts[pts.length - 1] || pts[0]);
    if (anchorPx) {
      setAnchorMenuPos(anchorPx);
    }
    setPendingPoints([]);
    setHoverPoint(null);
    if (!stayInDrawingMode) onToolComplete();
  };

  const handleViewportMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = (mainContainerRef.current || e.currentTarget).getBoundingClientRect();
    setPointerPx({ x: e.clientX - rect.left, y: e.clientY - rect.top });

    // Safety guard: if user released mouse outside viewport, clear stuck drag/brush/press state immediately
    if ((e.buttons & 1) === 0 && (dragState || isBrushing || drawPressRef.current || draggingPositionLineRef.current)) {
      if (draggingPositionLineRef.current) {
        setDraggingPositionLine(null);
      }
      if (dragState) {
        setDragState(null);
        pointerDownPxRef.current = null;
        hasMovedRef.current = false;
      }
      if (isBrushing) {
        setIsBrushing(false);
        setBrushPoints([]);
      }
      if (drawPressRef.current) {
        drawPressRef.current = null;
        setPendingPoints([]);
        setHoverPoint(null);
      }
    }

    if (draggingPositionLineRef.current && (e.buttons & 1) === 1 && mainSeriesRef.current) {
      const activeDrag = draggingPositionLineRef.current;
      const targetPos = positions.find((p) => p.id === activeDrag.positionId);
      const y = Math.max(1, Math.min(Math.max(2, rect.height - 1), e.clientY - rect.top));
      const priceRaw = mainSeriesRef.current.coordinateToPrice(y);
      if (targetPos && priceRaw !== null && Number.isFinite(Number(priceRaw))) {
        let nextPrice = Number(Number(priceRaw).toFixed(inst.decimals));
        const minStep = inst.pipSize;
        if (targetPos.side === 'LONG') {
          if (activeDrag.field === 'stopLoss') {
            nextPrice = Math.min(Number((targetPos.entryPrice - minStep).toFixed(inst.decimals)), Math.max(minStep, nextPrice));
          } else {
            nextPrice = Math.max(Number((targetPos.entryPrice + minStep).toFixed(inst.decimals)), nextPrice);
          }
        } else {
          if (activeDrag.field === 'stopLoss') {
            nextPrice = Math.max(Number((targetPos.entryPrice + minStep).toFixed(inst.decimals)), nextPrice);
          } else {
            nextPrice = Math.min(Number((targetPos.entryPrice - minStep).toFixed(inst.decimals)), Math.max(minStep, nextPrice));
          }
        }
        setDraggingPositionLine({ ...activeDrag, price: Number(nextPrice.toFixed(inst.decimals)) });
      }
      return;
    }

    // Shift-constrain when dragging handle or placing 2nd point of a multi-point tool
    let shiftAnchorPx: ScreenPoint | null = null;
    if (e.shiftKey) {
      if (dragState && dragState.handleIndex >= 0 && dragState.originalPoints.length >= 2) {
        const otherIdx = dragState.handleIndex === 0 ? 1 : dragState.handleIndex - 1;
        shiftAnchorPx = projectPoint(dragState.originalPoints[otherIdx]);
      } else if (!isCursorMode(activeTool) && pendingPoints.length > 0) {
        shiftAnchorPx = projectPoint(pendingPoints[pendingPoints.length - 1]);
      }
    }

    const pt = resolvePointerPoint(e.clientX, e.clientY, e.currentTarget, {
      ctrlKey: e.ctrlKey || e.metaKey,
      shiftAnchorPx,
    });

    // Handle active drag-to-move / drag-handle-resize (requires 5px threshold for body move so single-click stays crisp)
    if (dragState && pt && !drawingsLocked) {
      if (dragState.handleIndex === -1 && !hasMovedRef.current) {
        if (!hasExceededDragThreshold(pointerDownPxRef.current, { x: e.clientX, y: e.clientY }, 5)) {
          return;
        }
        hasMovedRef.current = true;
        setAnchorMenuPos(null);
      } else if (dragState.handleIndex >= 0 && !hasMovedRef.current) {
        if (!hasExceededDragThreshold(pointerDownPxRef.current, { x: e.clientX, y: e.clientY }, 3)) {
          return;
        }
        hasMovedRef.current = true;
        setAnchorMenuPos(null);
      }

      const target = drawings.find((d) => d.id === dragState.drawingId);
      if (target && !target.locked) {
        let nextPoints: DrawingPoint[];
        if (dragState.handleIndex >= 0) {
          nextPoints = dragState.originalPoints.map((op, i) =>
            i === dragState.handleIndex ? pt : op
          );
        } else {
          const tfSec = timeframeToSeconds(pane.timeframe);
          const barSlice = activeBarsRef.current;
          let dt = pt.time - dragState.startMousePt.time;
          let dp = pt.price - dragState.startMousePt.price;
          if (e.shiftKey) {
            const startPx = projectPoint(dragState.startMousePt);
            const curPx = { x: e.clientX - rect.left, y: e.clientY - rect.top };
            if (startPx) {
              if (Math.abs(curPx.x - startPx.x) >= Math.abs(curPx.y - startPx.y)) {
                dp = 0; // horizontal axis lock
              } else {
                dt = 0; // vertical axis lock
              }
            }
          }
          if (dt !== 0 && barSlice.length > 0) {
            const dLogical =
              unixTimeToLogical(pt.time, barSlice, tfSec) -
              unixTimeToLogical(dragState.startMousePt.time, barSlice, tfSec);
            nextPoints = dragState.originalPoints.map((op) => ({
              time: logicalToUnixTime(
                unixTimeToLogical(op.time, barSlice, tfSec) + dLogical,
                barSlice,
                tfSec
              ),
              price: Number((op.price + dp).toFixed(inst.decimals)),
            }));
          } else {
            nextPoints = dragState.originalPoints.map((op) => ({
              time: Math.round(op.time + dt),
              price: Number((op.price + dp).toFixed(inst.decimals)),
            }));
          }
        }
        saveDrawings(
          drawings.map((d) =>
            d.id === dragState.drawingId ? { ...d, points: nextPoints } : d
          )
        );
      }
      return;
    }

    // Handle Press-Drag-Release live stretch for 2-point tools (Fibonacci, Trendline, Rectangle, etc.)
    if (drawPressRef.current && supportsPressDragDraw(activeTool) && (e.buttons & 1) === 1 && pt) {
      if (!drawPressRef.current.dragged) {
        if (hasExceededDragThreshold(drawPressRef.current.startPx, { x: e.clientX, y: e.clientY }, 7)) {
          drawPressRef.current.dragged = true;
          setPendingPoints([drawPressRef.current.startPt]);
          setHoverPoint(pt);
        }
      } else {
        setHoverPoint(pt);
      }
      return;
    }

    if (isBrushing && (activeTool === 'brush' || activeTool === 'highlighter') && pt) {
      setBrushPoints((prev) => [...prev, pt]);
      return;
    }

    if (!isCursorMode(activeTool) && pendingPoints.length > 0 && pt) {
      setHoverPoint(pt);
    }
  };

  const handleViewportMouseUp = (e?: React.MouseEvent | MouseEvent) => {
    if (draggingPositionLineRef.current) {
      const done = draggingPositionLineRef.current;
      setDraggingPositionLine(null);
      const targetPos = positions.find((p) => p.id === done.positionId);
      if (targetPos && targetPos[done.field] !== done.price) {
        const updatedPositions = positions.map((p) =>
          p.id === done.positionId ? { ...p, [done.field]: done.price } : p
        );
        void savePositions(updatedPositions);
      }
      return;
    }

    if (dragState) {
      if (e && mainContainerRef.current) {
        const rect = mainContainerRef.current.getBoundingClientRect();
        setAnchorMenuPos({
          x: Math.max(12, Math.min(rect.width - 12, e.clientX - rect.left)),
          y: Math.max(48, Math.min(rect.height - 20, e.clientY - rect.top)),
        });
      }
      pointerDownPxRef.current = null;
      hasMovedRef.current = false;
      setDragState(null);
      return;
    }

    if (drawPressRef.current) {
      const press = drawPressRef.current;
      drawPressRef.current = null;
      if (press.dragged && supportsPressDragDraw(activeTool)) {
        const shiftAnchorPx = e && e.shiftKey ? projectPoint(press.startPt) : null;
        const endPt =
          e && mainContainerRef.current
            ? resolvePointerPoint(e.clientX, e.clientY, mainContainerRef.current, {
                ctrlKey: e.ctrlKey || e.metaKey,
                shiftAnchorPx,
              })
            : hoverPoint;
        suppressNextSvgClickRef.current = true;
        window.setTimeout(() => {
          suppressNextSvgClickRef.current = false;
        }, 60);
        if (endPt && (endPt.time !== press.startPt.time || endPt.price !== press.startPt.price)) {
          commitNewDrawing(activeTool, [press.startPt, endPt]);
        } else {
          setPendingPoints([]);
          setHoverPoint(null);
        }
        return;
      }
    }

    if (isBrushing && (activeTool === 'brush' || activeTool === 'highlighter')) {
      setIsBrushing(false);
      if (brushPoints.length >= 2) {
        commitNewDrawing(activeTool, brushPoints);
      }
      setBrushPoints([]);
    }
  };

  // Global mouseup & blur failsafe so drag or Fib drawing NEVER sticks to cursor
  const latestMouseUpRef = useRef(handleViewportMouseUp);
  latestMouseUpRef.current = handleViewportMouseUp;
  useEffect(() => {
    const onWinMouseUp = (ev: MouseEvent) => {
      if (dragState || isBrushing || drawPressRef.current || draggingPositionLineRef.current) {
        latestMouseUpRef.current(ev);
      }
    };
    const onWinBlur = () => {
      if (dragState || isBrushing || drawPressRef.current || draggingPositionLineRef.current) {
        setDraggingPositionLine(null);
        setDragState(null);
        setIsBrushing(false);
        setBrushPoints([]);
        drawPressRef.current = null;
        pointerDownPxRef.current = null;
        hasMovedRef.current = false;
      }
    };
    window.addEventListener('mouseup', onWinMouseUp);
    window.addEventListener('blur', onWinBlur);
    return () => {
      window.removeEventListener('mouseup', onWinMouseUp);
      window.removeEventListener('blur', onWinBlur);
    };
  }, [dragState, isBrushing, draggingPositionLine]);

  const handleSvgMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.stopPropagation();
      startPanForward(e, mainContainerRef.current);
      return;
    }
    if (e.button !== 0 || drawingsLocked || replaySelectMode) return;
    if (activeTool === 'brush' || activeTool === 'highlighter') {
      const pt = resolvePointerPoint(e.clientX, e.clientY, e.currentTarget, {
        ctrlKey: e.ctrlKey || e.metaKey,
      });
      if (!pt) return;
      setIsBrushing(true);
      setBrushPoints([pt]);
      return;
    }

    if (supportsPressDragDraw(activeTool) && pendingPoints.length === 0 && !dragState) {
      const pt = resolvePointerPoint(e.clientX, e.clientY, e.currentTarget, {
        ctrlKey: e.ctrlKey || e.metaKey,
      });
      if (pt) {
        drawPressRef.current = {
          startPx: { x: e.clientX, y: e.clientY },
          startPt: pt,
          dragged: false,
        };
      }
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    setContextMenu(null);
    if (suppressNextSvgClickRef.current) {
      suppressNextSvgClickRef.current = false;
      return;
    }

    // Bar Replay Scissors Jump-to-Bar
    if (replaySelectMode && onSelectReplayBar) {
      const pt = resolvePointerPoint(e.clientX, e.clientY, e.currentTarget);
      if (pt && barsRef.current.length > 0) {
        const idx = barsRef.current.findIndex((b) => b.time >= pt.time);
        const clampedIdx = idx === -1 ? barsRef.current.length : Math.max(15, idx + 1);
        onSelectReplayBar(clampedIdx);
      }
      return;
    }

    if (isCursorMode(activeTool)) {
      selectDrawing(null);
      return;
    }
    if (activeTool === 'brush' || activeTool === 'highlighter' || drawingsLocked) return;

    const shiftAnchorPx =
      e.shiftKey && pendingPoints.length > 0
        ? projectPoint(pendingPoints[pendingPoints.length - 1])
        : null;
    const pt = resolvePointerPoint(e.clientX, e.clientY, e.currentTarget, {
      ctrlKey: e.ctrlKey || e.metaKey,
      shiftAnchorPx,
    });
    if (!pt) return;

    // Text / Callout / Price Label / Sticker use promptless inline floating input
    if (activeTool === 'text' || activeTool === 'price_label' || activeTool === 'emoji') {
      if (activeTool === 'price_label') {
        commitNewDrawing('price_label', [pt]);
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      setInlineTextPrompt({
        point: pt,
        tool: activeTool,
        screen: { x: e.clientX - rect.left, y: e.clientY - rect.top },
        value: activeTool === 'emoji' ? '★ Key Level' : '',
      });
      return;
    }

    // Long / Short Position single-click spawn with smart TP/SL proportions
    if (activeTool === 'long_position' || activeTool === 'short_position') {
      const span = Math.max(pt.price * 0.008, inst.pipSize * 40);
      const tfSec = timeframeToSeconds(pane.timeframe);
      const endTime = logicalToUnixTime(
        unixTimeToLogical(pt.time, activeBarsRef.current, tfSec) + 14,
        activeBarsRef.current,
        tfSec
      );
      const points =
        activeTool === 'long_position'
          ? [pt, { time: endTime, price: Number((pt.price + span * 1.5).toFixed(inst.decimals)) }, { time: endTime, price: Number((pt.price - span * 0.75).toFixed(inst.decimals)) }]
          : [pt, { time: endTime, price: Number((pt.price - span * 1.5).toFixed(inst.decimals)) }, { time: endTime, price: Number((pt.price + span * 0.75).toFixed(inst.decimals)) }];
      commitNewDrawing(activeTool, points);
      return;
    }

    const required = getRequiredPointsForTool(activeTool);
    if (required === 1) {
      commitNewDrawing(activeTool, [pt]);
      return;
    }

    const nextPending = [...pendingPoints, pt];
    if (nextPending.length >= required) {
      if (activeTool === 'callout') {
        const rect = e.currentTarget.getBoundingClientRect();
        setInlineTextPrompt({
          point: nextPending[0],
          tool: 'callout',
          screen: { x: e.clientX - rect.left, y: e.clientY - rect.top },
          value: '',
        });
        setPendingPoints(nextPending);
        return;
      }
      commitNewDrawing(activeTool, nextPending);
    } else {
      setPendingPoints(nextPending);
      setHoverPoint(pt);
    }
  };

  const handleSvgDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (activeTool === 'path' && pendingPoints.length >= 2) {
      e.stopPropagation();
      commitNewDrawing('path', pendingPoints);
    }
  };

  const handleDrawingBodyMouseDown = (drawing: DrawingObject, e: React.MouseEvent) => {
    if (e.button === 2) return; // handled by context menu
    e.stopPropagation();
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      startPanForward(e, mainContainerRef.current);
      return;
    }
    drawPressRef.current = null;
    setPendingPoints([]);
    setHoverPoint(null);

    if (activeTool === 'eraser') {
      if (!drawingsLocked && !drawing.locked) {
        saveDrawings(drawings.filter((d) => d.id !== drawing.id));
        if (selectedDrawingId === drawing.id) selectDrawing(null);
      }
      return;
    }

    if (!mainContainerRef.current) return;
    if (drawingsLocked || drawing.locked) {
      startPanForward(e, mainContainerRef.current, () => {
        if (!mainContainerRef.current) return;
        const rect = mainContainerRef.current.getBoundingClientRect();
        setAnchorMenuPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        selectDrawing(drawing.id);
      });
      return;
    }
    const rect = mainContainerRef.current.getBoundingClientRect();
    pointerDownPxRef.current = { x: e.clientX, y: e.clientY };
    hasMovedRef.current = false;
    setAnchorMenuPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });

    const pt = resolvePointerPoint(e.clientX, e.clientY, mainContainerRef.current);
    if (!pt) {
      selectDrawing(drawing.id);
      return;
    }

    // TradingView Ctrl+Drag clones drawing immediately in place and drags the clone!
    if ((e.ctrlKey || e.metaKey) && !drawingsLocked) {
      const cloned: DrawingObject = {
        ...drawing,
        id: `drw_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        points: drawing.points.map((p) => ({ ...p })),
        locked: false,
        createdAt: new Date().toISOString(),
      };
      saveDrawings([...drawings, cloned]);
      selectDrawing(cloned.id);
      setDragState({
        drawingId: cloned.id,
        handleIndex: -1,
        startMousePt: pt,
        originalPoints: cloned.points.map((p) => ({ ...p })),
      });
      return;
    }

    selectDrawing(drawing.id);
    setDragState({
      drawingId: drawing.id,
      handleIndex: -1,
      startMousePt: pt,
      originalPoints: drawing.points.map((p) => ({ ...p })),
    });
  };

  const handleDrawingBodyClick = (drawing: DrawingObject, e: React.MouseEvent) => {
    e.stopPropagation();
    if (suppressNextSvgClickRef.current) {
      suppressNextSvgClickRef.current = false;
      return;
    }
    drawPressRef.current = null;
    if (activeTool === 'eraser') return;
    selectDrawing(drawing.id);
    if (mainContainerRef.current) {
      const rect = mainContainerRef.current.getBoundingClientRect();
      setAnchorMenuPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }
  };

  const handleDrawingHandleMouseDown = (drawing: DrawingObject, handleIndex: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      startPanForward(e, mainContainerRef.current);
      return;
    }
    drawPressRef.current = null;
    if (!mainContainerRef.current) return;
    if (drawingsLocked || drawing.locked) {
      startPanForward(e, mainContainerRef.current, () => selectDrawing(drawing.id));
      return;
    }
    selectDrawing(drawing.id);
    const pt = resolvePointerPoint(e.clientX, e.clientY, mainContainerRef.current);
    if (!pt) return;
    pointerDownPxRef.current = { x: e.clientX, y: e.clientY };
    hasMovedRef.current = false;
    setDragState({
      drawingId: drawing.id,
      handleIndex,
      startMousePt: pt,
      originalPoints: drawing.points.map((p) => ({ ...p })),
    });
  };

  const handleOpenContextMenu = (e: React.MouseEvent, drawing: DrawingObject | null) => {
    e.preventDefault();
    e.stopPropagation();
    if (drawing) selectDrawing(drawing.id);
    const pt = mainContainerRef.current
      ? resolvePointerPoint(e.clientX, e.clientY, mainContainerRef.current)
      : null;
    const menuW = 244;
    const menuH = drawing ? 260 : 195;
    const x = Math.min(window.innerWidth - menuW - 8, Math.max(8, e.clientX));
    const y = Math.min(window.innerHeight - menuH - 8, Math.max(8, e.clientY));
    setContextMenu({
      x,
      y,
      priceAtCursor: pt?.price ?? displayPrice,
      drawing,
    });
  };

  const handleTakeSnapshot = () => {
    const chart = chartRef.current;
    if (!chart || typeof chart.takeScreenshot !== 'function') return;
    const canvas = chart.takeScreenshot();
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `SBT_${pane.symbol}_${pane.timeframe}.png`;
    a.click();
  };

  const symbolDrawings = useMemo(
    () =>
      drawingsHidden
        ? []
        : drawings.filter(
            (d) => d.symbol === pane.symbol && isDrawingVisibleOnTimeframe(d, pane.timeframe)
          ),
    [drawings, pane.symbol, pane.timeframe, drawingsHidden]
  );

  const openSymbolPositions = useMemo(
    () => positions.filter((p) => p.symbol === pane.symbol && p.status === 'OPEN'),
    [positions, pane.symbol]
  );

  const handleOpenNewOrderFromChart = async (order: {
    symbol: string;
    side: 'LONG' | 'SHORT';
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
    lotSize: number;
    notes?: string;
    clientClickedAt?: string;
    requestId?: string;
  }) => {
    const newPos: PortfolioPosition = {
      id: `pos_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      symbol: order.symbol,
      side: order.side,
      entryPrice: order.entryPrice,
      stopLoss: order.stopLoss,
      takeProfit: order.takeProfit,
      lotSize: order.lotSize,
      status: 'OPEN',
      openedAt: new Date().toISOString(),
      notes: order.notes,
    };
    await savePositions([newPos, ...positions], {
      clientClickedAt: order.clientClickedAt,
      requestId: order.requestId,
    });
    pushNotification({
      title: `Entry ${order.side} ${order.symbol} Tercatat`,
      body: `${order.lotSize} lot @ ${order.entryPrice.toFixed(inst.decimals)} (SL ${order.stopLoss.toFixed(inst.decimals)} · TP ${order.takeProfit.toFixed(inst.decimals)})`,
      severity: 'success',
    });
  };

  const handleSavePositionSlTp = async (
    positionId: string,
    patch: {
      stopLoss: number;
      takeProfit: number;
      lotSize: number;
      notes?: string;
      clientClickedAt?: string;
      requestId?: string;
    }
  ) => {
    const { clientClickedAt, requestId, ...posPatch } = patch;
    const next = positions.map((p) => (p.id === positionId ? { ...p, ...posPatch } : p));
    await savePositions(next, { clientClickedAt, requestId });
    pushNotification({
      title: `SL / TP Diperbarui: ${pane.symbol}`,
      body: `SL ${patch.stopLoss.toFixed(inst.decimals)} · TP ${patch.takeProfit.toFixed(inst.decimals)}`,
      severity: 'info',
    });
  };

  const handleClosePositionFromChart = async (
    pos: PortfolioPosition,
    meta?: { clientClickedAt?: string; requestId?: string }
  ) => {
    const closePrice = Number((displayPrice || pos.entryPrice).toFixed(inst.decimals));
    const pnl = calculatePositionPnL(pos, closePrice);
    const next = positions.map((p) =>
      p.id === pos.id
        ? { ...p, status: 'CLOSED' as const, closePrice, closedAt: new Date().toISOString() }
        : p
    );
    await savePositions(next, {
      clientClickedAt: meta?.clientClickedAt || new Date().toISOString(),
      requestId: meta?.requestId,
    });
    const sign = pnl >= 0 ? '+' : '-';
    pushNotification({
      title: `Posisi ${pos.symbol} ${pos.side} Ditutup`,
      body: `Exit @ ${closePrice.toFixed(inst.decimals)} (${sign}$${Math.abs(pnl).toLocaleString()})`,
      severity: pnl >= 0 ? 'success' : 'warning',
    });
  };

  const selectedDrawing = useMemo(
    () => symbolDrawings.find((d) => d.id === selectedDrawingId) || null,
    [symbolDrawings, selectedDrawingId]
  );

  const projectPrice = (price: number): number | null => {
    const series = mainSeriesRef.current;
    if (!series) return null;
    const y = series.priceToCoordinate(price);
    return y !== null && Number.isFinite(Number(y)) ? Number(y) : null;
  };

  const projectPoint = (pt: DrawingPoint) => {
    const chart = chartRef.current;
    const series = mainSeriesRef.current;
    if (!chart || !series) return null;

    const y = series.priceToCoordinate(pt.price);
    if (y === null || !Number.isFinite(Number(y))) return null;

    const ts = chart.timeScale();
    const rawX = ts.timeToCoordinate(pt.time as Time);
    let xCoord: number | null =
      rawX !== null && Number.isFinite(Number(rawX)) ? Number(rawX) : null;
    if (xCoord === null) {
      const tfSec = timeframeToSeconds(pane.timeframe);
      const logical = unixTimeToLogical(pt.time, activeBarsRef.current, tfSec);
      const coord = ts.logicalToCoordinate(logical as Logical);
      if (coord !== null && Number.isFinite(Number(coord))) {
        xCoord = Number(coord);
      } else {
        const vr = ts.getVisibleLogicalRange();
        const plotWidth = Math.max(1, ts.width() || canvasDims.width - 68);
        if (vr && vr.to > vr.from) {
          xCoord = ((logical - vr.from) / (vr.to - vr.from)) * plotWidth;
        }
      }
    }
    if (xCoord === null || !Number.isFinite(xCoord)) return null;
    return { x: xCoord, y: Number(y) };
  };

  const applyRangePreset = (daysBack: number | 'YTD' | 'ALL') => {
    const chart = chartRef.current;
    const all = activeBarsRef.current;
    if (!chart || all.length === 0) return;
    if (daysBack === 'ALL') {
      skipNextEdgeLoadRef.current = true;
      chart.timeScale().fitContent();
      if (hasMoreHistoryRef.current && !loadingOlderRef.current) {
        void loadOlderHistory(true);
      }
      setRenderTick((t) => t + 1);
      return;
    }
    const lastTs = all[all.length - 1].time;
    const fromTs =
      daysBack === 'YTD'
        ? Math.floor(new Date(new Date().getUTCFullYear(), 0, 1).getTime() / 1000)
        : lastTs - daysBack * 86400;
    const startIdx = Math.max(
      0,
      all.findIndex((b) => b.time >= fromTs)
    );
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, startIdx),
      to: all.length + 5,
    });
    setRenderTick((t) => t + 1);
  };

  const latestBar = hoveredBar || activeBars[activeBars.length - 1];
  const displayPrice =
    replayLimit && replayLimit > 0
      ? latestBar?.close || 0
      : liveQuote?.price || latestBar?.close || 0;
  const bidPrice = liveQuote?.bid && !(replayLimit && replayLimit > 0) ? liveQuote.bid : displayPrice;
  const askPrice =
    liveQuote?.ask && !(replayLimit && replayLimit > 0)
      ? liveQuote.ask
      : displayPrice
      ? displayPrice + inst.pipSize * 2
      : 0;
  const spreadPips =
    liveQuote?.spread && !(replayLimit && replayLimit > 0) ? liveQuote.spread : askPrice - bidPrice;
  const priceTagPositive = latestBar ? latestBar.close >= latestBar.open : true;

  const ghostPreviewDrawing: DrawingObject | null =
    !isCursorMode(activeTool) && pendingPoints.length > 0 && hoverPoint
      ? {
          id: 'ghost-preview',
          symbol: pane.symbol,
          type: activeTool,
          points: [...pendingPoints, hoverPoint],
          color: getDefaultColorForTool(activeTool),
          strokeWidth: 2,
          lineStyle: 'dashed',
          fillOpacity: 0.14,
          createdAt: '',
        }
      : null;

  return (
    <div
      className={`flex flex-col overflow-hidden ${
        isExpanded ? 'border-0 rounded-none' : 'border border-slate-800/90 rounded-lg'
      }`}
      style={{
        backgroundColor: chartAppearance.background,
        height: height ? `${height}px` : '100%',
      }}
    >
      {/* Pane Top Toolbar (balanced compact sizing so chart canvas stays wide & clean) */}
      <div
        className={`shrink-0 border-b border-slate-800/90 bg-[#0A0E17] ${
          minimalChrome
            ? 'flex flex-wrap items-center justify-between gap-1.5 px-2 sm:px-2.5 py-1 min-h-[36px]'
            : 'flex flex-col gap-1 px-2 sm:px-2.5 py-1.5'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 min-w-0 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="hidden sm:flex w-5 h-5 rounded-full bg-amber-500/20 border border-amber-400/60 items-center justify-center text-[10px] font-mono font-bold text-amber-300 shrink-0">
              {pane.symbol.slice(0, 2)}
            </span>
            <span className="font-mono font-bold text-slate-100 whitespace-nowrap text-xs sm:text-sm">
              {pane.symbol}
            </span>
            {!compact && !minimalChrome && (
              <span className="text-[11px] text-slate-400 truncate max-w-[135px] hidden lg:inline">{inst.name}</span>
            )}
            {displayPrice > 0 && (
              <div className="flex items-center gap-1.5 font-mono tabular-nums whitespace-nowrap text-[11px] sm:text-xs">
                <span className="text-slate-100 font-bold text-xs sm:text-sm">
                  {displayPrice.toLocaleString('en-US', { minimumFractionDigits: inst.decimals, maximumFractionDigits: inst.decimals })}
                </span>
                {liveQuote && (
                  <span className={`font-semibold ${liveQuote.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {liveQuote.changePercent >= 0 ? '+' : ''}
                    {liveQuote.changePercent.toFixed(2)}%
                  </span>
                )}
                {!minimalChrome && (
                  <span className="text-[10px] text-slate-400 hidden xl:inline">
                    {liveQuote?.source || feedMeta.source}
                  </span>
                )}
              </div>
            )}
          </div>

          {!minimalChrome && (
            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 ml-auto">
              {onOpenObjectTree && (
                <button
                  type="button"
                  aria-label="Open Object Tree"
                  onClick={onOpenObjectTree}
                  className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-cyan-300"
                  title="Object Tree (Indicators & Drawings)"
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label={`Snapshot ${pane.symbol} chart`}
                onClick={handleTakeSnapshot}
                className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white"
                title="Take Chart Snapshot (PNG)"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Zoom out ${pane.symbol}`}
                onClick={() => zoomChart(1.35)}
                className="hidden sm:inline-flex p-1.5 rounded hover:bg-slate-800 text-slate-300"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Zoom in ${pane.symbol}`}
                onClick={() => zoomChart(0.72)}
                className="hidden sm:inline-flex p-1.5 rounded hover:bg-slate-800 text-slate-300"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {onToggleExpand && (
                <button
                  type="button"
                  aria-label={isExpanded ? `Restore ${pane.symbol} size` : `Enlarge ${pane.symbol} pair chart`}
                  onClick={onToggleExpand}
                  className="inline-flex items-center gap-1 p-1.5 sm:px-2 sm:py-1 rounded hover:bg-slate-800 text-amber-400 text-xs font-medium whitespace-nowrap"
                  title={isExpanded ? 'Exit Enlarge' : 'Enlarge Pair Chart'}
                >
                  {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span className="hidden md:inline">{isExpanded ? 'Restore' : 'Enlarge'}</span>
                </button>
              )}
              <button
                type="button"
                aria-label={`Create price alert for ${pane.symbol}`}
                onClick={() => onQuickAlert(pane.symbol, displayPrice)}
                className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-amber-400 transition-colors"
                title="Set Price Alert (Alt+A)"
              >
                <Bell className="w-3.5 h-3.5" />
              </button>
              {symbolDrawings.length > 0 && (
                <button
                  type="button"
                  aria-label={`Clear drawings for ${pane.symbol}`}
                  onClick={() => {
                    saveDrawings(drawings.filter((d) => d.symbol !== pane.symbol));
                    selectDrawing(null);
                  }}
                  className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-rose-400 transition-colors"
                  title="Clear symbol drawings"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Primary Chart Controls (Timeframe, Chart Type, Indicators, Entry LONG & SHORT) */}
        <div
          className={`flex items-center shrink-0 gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0 ${
            minimalChrome ? 'ml-auto' : ''
          }`}
        >
          {/* TradingView Quick Timeframe Pills + Full Interval Menu */}
          {!compact ? (
            <div className="flex items-center gap-0.5 bg-[#131B2B] border border-slate-700/80 rounded p-0.5 shrink-0">
              {QUICK_TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => onUpdatePane({ timeframe: tf })}
                  className={`px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs font-mono rounded transition-colors whitespace-nowrap ${
                    pane.timeframe === tf
                      ? 'bg-[#2962FF] text-white font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {tf}
                </button>
              ))}
              <select
                aria-label={`Timeframe for ${pane.symbol}`}
                value={pane.timeframe}
                onChange={(e) => onUpdatePane({ timeframe: e.target.value as Timeframe })}
                className="bg-[#0D131F] border border-slate-700/70 rounded text-slate-200 text-[11px] sm:text-xs font-mono font-medium px-1.5 py-0.5 focus:outline-none cursor-pointer"
                title="All Timeframes (1s - 1M)"
              >
                {TIMEFRAMES.map((tf) => (
                  <option key={tf} value={tf} className="bg-[#131B2B]">
                    {tf}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <select
              aria-label={`Timeframe for ${pane.symbol}`}
              value={pane.timeframe}
              onChange={(e) => onUpdatePane({ timeframe: e.target.value as Timeframe })}
              className="bg-[#131B2B] border border-slate-700/80 text-slate-100 text-[11px] sm:text-xs font-mono font-semibold px-2 py-1 rounded focus:outline-none focus:border-amber-500 shrink-0"
            >
              {TIMEFRAMES.map((tf) => (
                <option key={tf} value={tf}>
                  {tf}
                </option>
              ))}
            </select>
          )}

          {/* Chart Type Selector */}
          <select
            aria-label={`Chart type for ${pane.symbol}`}
            value={pane.chartType}
            onChange={(e) => onUpdatePane({ chartType: e.target.value as ChartType })}
            className="bg-[#131B2B] border border-slate-700/80 text-slate-200 text-[11px] sm:text-xs font-medium px-2 py-1 rounded focus:outline-none focus:border-amber-500 shrink-0 cursor-pointer"
          >
            {CHART_TYPES.map((ct) => (
              <option key={ct.id} value={ct.id}>
                {ct.label}
              </option>
            ))}
          </select>

          {/* TradingView + Compare Symbol Overlay */}
          {!compact && (
            <div className="inline-flex items-center gap-1 bg-[#131B2B] border border-slate-700/80 rounded px-2 py-1 text-[11px] sm:text-xs shrink-0">
              <GitCompareArrows className="w-3 h-3 text-purple-400 shrink-0" />
              <select
                aria-label="Compare symbol overlay"
                value={pane.compareSymbol || ''}
                onChange={(e) => onUpdatePane({ compareSymbol: e.target.value || null })}
                className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
                title="Compare / Overlay Symbol"
              >
                <option value="" className="bg-[#131B2B]">Compare</option>
                {COMPARE_SYMBOLS.filter((s) => s !== pane.symbol).map((sym) => (
                  <option key={sym} value={sym} className="bg-[#131B2B]">
                    vs {sym}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenIndicators}
            className="inline-flex items-center gap-1 font-semibold bg-[#131B2B] hover:bg-slate-800 border border-amber-500/40 text-amber-300 px-2 py-1 text-[11px] sm:text-xs rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BarChart2 className="w-3.5 h-3.5 text-amber-400" />
            <span>Indicators ({pane.indicators.length})</span>
          </button>

          {onOpenColors && !minimalChrome && (
            <button
              type="button"
              onClick={onOpenColors}
              aria-label="Edit Chart Colors"
              title="Edit Chart Colors"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] sm:text-xs font-medium bg-[#131B2B] hover:bg-slate-800 border border-slate-700/80 text-cyan-300 rounded transition-colors whitespace-nowrap shrink-0"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Colors</span>
            </button>
          )}

          {/* Direct Entry BUY/LONG & SELL/SHORT Buttons */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                setTradeTicket({
                  open: true,
                  side: 'LONG',
                })
              }
              aria-label={`Entry BUY LONG ${pane.symbol}`}
              title="Buka Entry BUY / LONG & Atur SL/TP"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] sm:text-xs font-mono font-bold bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/65 text-emerald-200 hover:text-white rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>BUY / LONG</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setTradeTicket({
                  open: true,
                  side: 'SHORT',
                })
              }
              aria-label={`Entry SELL SHORT ${pane.symbol}`}
              title="Buka Entry SELL / SHORT & Atur SL/TP"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] sm:text-xs font-mono font-bold bg-rose-600/20 hover:bg-rose-600 border border-rose-500/65 text-rose-200 hover:text-white rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <TrendingDown className="w-3.5 h-3.5" />
              <span>SELL / SHORT</span>
            </button>
          </div>

          {minimalChrome && (
            <div className="flex items-center gap-0.5 shrink-0 pl-0.5 border-l border-slate-800">
              {onOpenObjectTree && (
                <button
                  type="button"
                  aria-label="Open Object Tree"
                  onClick={onOpenObjectTree}
                  className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-cyan-300"
                  title="Object Tree (Indicators & Drawings)"
                >
                  <Layers className="w-3 h-3" />
                </button>
              )}
              {onOpenColors && (
                <button
                  type="button"
                  onClick={onOpenColors}
                  aria-label="Edit Chart Colors"
                  title="Edit Chart Colors"
                  className="p-1 rounded hover:bg-slate-800 text-cyan-300"
                >
                  <Palette className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                aria-label={`Snapshot ${pane.symbol} chart`}
                onClick={handleTakeSnapshot}
                className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white"
                title="Take Chart Snapshot (PNG)"
              >
                <Camera className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={`Zoom out ${pane.symbol}`}
                onClick={() => zoomChart(1.35)}
                className="hidden sm:inline-flex p-1 rounded hover:bg-slate-800 text-slate-300"
                title="Zoom Out"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={`Zoom in ${pane.symbol}`}
                onClick={() => zoomChart(0.72)}
                className="hidden sm:inline-flex p-1 rounded hover:bg-slate-800 text-slate-300"
                title="Zoom In"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={`Create price alert for ${pane.symbol}`}
                onClick={() => onQuickAlert(pane.symbol, displayPrice)}
                className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-amber-400"
                title="Set Price Alert (Alt+A)"
              >
                <Bell className="w-3 h-3" />
              </button>
              {symbolDrawings.length > 0 && (
                <button
                  type="button"
                  aria-label={`Clear drawings for ${pane.symbol}`}
                  onClick={() => {
                    saveDrawings(drawings.filter((d) => d.symbol !== pane.symbol));
                    selectDrawing(null);
                  }}
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-rose-400"
                  title="Clear symbol drawings"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
              {onToggleExpand && (
                <button
                  type="button"
                  aria-label={isExpanded ? `Restore ${pane.symbol} size` : `Enlarge ${pane.symbol} pair chart`}
                  onClick={onToggleExpand}
                  className="p-1 rounded hover:bg-slate-800 text-amber-400"
                  title={isExpanded ? 'Restore Size' : 'Enlarge Pair Chart'}
                >
                  {isExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Chart Viewport with TradingView Legend, Bid/Ask Box, Floating Toolbar, Favorites Bar, Dual Watermark & SVG Drawings */}
      <div
        ref={viewportRef}
        className="relative flex-1 min-h-0 w-full select-none overflow-hidden"
        data-testid={`chart-canvas-${pane.symbol}`}
        onMouseMove={handleViewportMouseMove}
        onMouseUp={handleViewportMouseUp}
        onMouseLeave={() => setPointerPx(null)}
        onContextMenu={(e) => handleOpenContextMenu(e, null)}
      >
        {loading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 text-xs font-mono text-slate-300">
            Loading {pane.symbol} {pane.timeframe} market data...
          </div>
        )}
        {loadingOlderHistory && !loading && (
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 rounded bg-slate-900/90 border border-slate-700/80 px-2.5 py-0.5 text-[10px] font-mono text-cyan-300 shadow">
            Memuat candle masa lalu...
          </div>
        )}
        {error && !loading && (
          <div className="flex items-center justify-center gap-2 py-24 px-4 text-xs text-rose-400 bg-black">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Selected Drawing Floating Quick-Toolbar + Single-Click Anchored Action Menu */}
        {selectedDrawing && (
          <DrawingFloatingToolbar
            drawing={selectedDrawing}
            onUpdate={(patch) =>
              saveDrawings(
                drawings.map((d) => (d.id === selectedDrawing.id ? { ...d, ...patch } : d))
              )
            }
            onOpenSettings={() => setEditingDrawing(selectedDrawing)}
            onDuplicate={() => {
              const cloned: DrawingObject = {
                ...selectedDrawing,
                id: `drw_${Date.now()}_copy`,
                points: selectedDrawing.points.map((p) => ({
                  time: p.time + 3600,
                  price: Number((p.price * 1.001).toFixed(inst.decimals)),
                })),
                createdAt: new Date().toISOString(),
              };
              saveDrawings([...drawings, cloned]);
              selectDrawing(cloned.id);
            }}
            onDelete={() => {
              saveDrawings(drawings.filter((d) => d.id !== selectedDrawing.id));
              selectDrawing(null);
            }}
          />
        )}

        {selectedDrawing && anchorMenuPos && !editingDrawing && !dragState && (
          <div
            data-testid="drawing-single-click-menu"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="absolute z-40 flex items-center gap-1.5 bg-[#1E222D] border border-[#2962FF]/80 rounded-md px-2.5 py-1.5 shadow-2xl text-xs"
            style={{
              left: `${Math.max(12, Math.min(canvasDims.width - 285, anchorMenuPos.x))}px`,
              top: `${Math.max(48, Math.min(canvasDims.height - 52, anchorMenuPos.y - 46))}px`,
            }}
          >
            <span className="text-[11px] font-semibold text-slate-200 max-w-[96px] truncate">
              {selectedDrawing.type === 'fibonacci' ? 'Fib' : getToolDisplayName(selectedDrawing.type)}
            </span>
            <button
              type="button"
              onClick={() => setEditingDrawing(selectedDrawing)}
              className="px-2 py-0.5 rounded bg-[#2962FF] hover:bg-blue-500 text-white font-semibold text-[11px] cursor-pointer"
            >
              Edit
            </button>
            {(selectedDrawing.type === 'long_position' || selectedDrawing.type === 'short_position') &&
              selectedDrawing.points.length >= 3 && (
                <button
                  type="button"
                  onClick={() => {
                    setTradeTicket({
                      open: true,
                      side: selectedDrawing.type === 'long_position' ? 'LONG' : 'SHORT',
                      initialEntryPrice: selectedDrawing.points[0].price,
                      initialTakeProfit: selectedDrawing.points[1].price,
                      initialStopLoss: selectedDrawing.points[2].price,
                    });
                    setAnchorMenuPos(null);
                  }}
                  className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  Catat Entry
                </button>
              )}
            <input
              type="color"
              aria-label="Ubah warna cepat"
              value={selectedDrawing.fibOneColor || selectedDrawing.color}
              onChange={(e) =>
                saveDrawings(
                  drawings.map((d) =>
                    d.id === selectedDrawing.id
                      ? d.type === 'fibonacci' || d.type === 'fib_extension'
                        ? { ...d, fibOneColor: e.target.value, color: e.target.value }
                        : { ...d, color: e.target.value }
                      : d
                  )
                )
              }
              className="w-5 h-5 bg-transparent border border-slate-600 rounded cursor-pointer"
              title="Ubah Warna"
            />
            <button
              type="button"
              onClick={() => {
                saveDrawings(drawings.filter((d) => d.id !== selectedDrawing.id));
                selectDrawing(null);
              }}
              className="px-2 py-0.5 rounded bg-rose-600/90 hover:bg-rose-500 text-white font-semibold text-[11px] cursor-pointer"
            >
              Hapus
            </button>
            <button
              type="button"
              aria-label="Tutup menu cepat"
              onClick={() => setAnchorMenuPos(null)}
              className="text-slate-400 hover:text-white p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* TradingView Floating Favorite Drawing Tools Bar */}
        {!compact && showFavoritesBar && favoriteTools.length > 0 && onSelectTool && onHideFavoritesBar && (
          <div className="hidden md:block absolute top-2 right-20 z-30">
            <FavoriteToolsToolbar
              favoriteTools={favoriteTools}
              activeTool={activeTool}
              onSelectTool={onSelectTool}
              onHide={onHideFavoritesBar}
            />
          </div>
        )}

        {/* Top-Left Interactive OHLCV, Big Bid/Ask Entry Box & Editable Indicator Legend */}
        <div
          className={`pointer-events-none absolute z-30 flex flex-col max-w-[88%] sm:max-w-[78%] top-2 gap-1 ${
            pane.compareSymbol ? 'left-16' : 'left-2 sm:left-3'
          }`}
        >
          {latestBar && !minimalChrome && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums bg-black/55 rounded w-fit text-[10px] sm:text-[11px] px-2 py-0.5">
              <span className="font-bold text-slate-100">{pane.symbol} · {pane.timeframe}</span>
              <span className="hidden sm:inline text-slate-400">O <strong className="text-slate-200">{latestBar.open.toFixed(inst.decimals)}</strong></span>
              <span className="hidden sm:inline text-slate-400">H <strong style={{ color: chartAppearance.upColor }}>{latestBar.high.toFixed(inst.decimals)}</strong></span>
              <span className="hidden sm:inline text-slate-400">L <strong style={{ color: chartAppearance.downColor }}>{latestBar.low.toFixed(inst.decimals)}</strong></span>
              <span className="text-slate-400">C <strong className="text-slate-100">{latestBar.close.toFixed(inst.decimals)}</strong></span>
              {pane.compareSymbol && (
                <span
                  className="pointer-events-auto inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-950/70 border border-purple-500/50 text-purple-300 text-[10px]"
                  onMouseDown={(e) => startPanForward(e, mainContainerRef.current)}
                  onClickCapture={(e) => {
                    if (suppressHudClickRef.current) {
                      e.stopPropagation();
                      e.preventDefault();
                    }
                  }}
                >
                  vs {pane.compareSymbol}
                  <button
                    type="button"
                    aria-label={`Remove compare ${pane.compareSymbol}`}
                    onClick={() => onUpdatePane({ compareSymbol: null })}
                    className="hover:text-white"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              )}
            </div>
          )}

          {/* TradingView Interactive Bid / Spread / Ask Quick Entry Buttons */}
          {!compact && displayPrice > 0 && (
            <div
              className="pointer-events-auto inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-mono tabular-nums w-fit"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label={`Open SELL SHORT ${pane.symbol}`}
                onClick={() =>
                  setTradeTicket({
                    open: true,
                    side: 'SHORT',
                  })
                }
                title="Klik untuk Open SELL (SHORT) & Atur SL/TP"
                className={
                  minimalChrome
                    ? 'flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#9F1D35] hover:bg-rose-600 text-white font-semibold shadow-sm transition-colors cursor-pointer'
                    : 'flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded border border-rose-500/80 bg-rose-950/80 hover:bg-rose-600 text-rose-100 hover:text-white font-semibold shadow-sm transition-colors cursor-pointer'
                }
              >
                <span>{bidPrice.toLocaleString('en-US', { minimumFractionDigits: inst.decimals, maximumFractionDigits: inst.decimals })}</span>
                <span className={`text-[9px] sm:text-[10px] font-bold ${minimalChrome ? 'text-rose-200' : 'text-rose-300'}`}>SELL</span>
              </button>
              <span
                className={
                  minimalChrome
                    ? 'px-1 py-0.5 text-slate-300 text-[10px] font-medium'
                    : 'px-1.5 py-0.5 rounded bg-slate-900/75 text-slate-300 text-[10px] font-medium'
                }
              >
                {spreadPips.toFixed(inst.decimals)}
              </span>
              <button
                type="button"
                aria-label={`Open BUY LONG ${pane.symbol}`}
                onClick={() =>
                  setTradeTicket({
                    open: true,
                    side: 'LONG',
                  })
                }
                title="Klik untuk Open BUY (LONG) & Atur SL/TP"
                className={
                  minimalChrome
                    ? 'flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1E40AF] hover:bg-blue-600 text-white font-semibold shadow-sm transition-colors cursor-pointer'
                    : 'flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded border border-emerald-500/80 bg-emerald-950/80 hover:bg-emerald-600 text-emerald-100 hover:text-white font-semibold shadow-sm transition-colors cursor-pointer'
                }
              >
                <span>{askPrice.toLocaleString('en-US', { minimumFractionDigits: inst.decimals, maximumFractionDigits: inst.decimals })}</span>
                <span className={`text-[9px] sm:text-[10px] font-bold ${minimalChrome ? 'text-blue-200' : 'text-emerald-300'}`}>BUY</span>
              </button>
            </div>
          )}

          {pane.indicators.length > 0 && (
            <div
              className="pointer-events-auto flex flex-col gap-0.5 items-start"
              onMouseDown={(e) => startPanForward(e, mainContainerRef.current)}
              onClickCapture={(e) => {
                if (suppressHudClickRef.current) {
                  e.stopPropagation();
                  e.preventDefault();
                }
              }}
            >
              {!hudIndicatorsExpanded ? (
                <button
                  type="button"
                  onClick={() => setHudIndicatorsExpanded(true)}
                  className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-mono font-medium px-2 py-0.5 rounded bg-black/70 hover:bg-black/90 border border-slate-700/80 text-slate-200"
                  title="Tampilkan daftar indikator aktif"
                >
                  <span>Indikator ({pane.indicators.length})</span>
                  <span className="text-amber-400">▾</span>
                </button>
              ) : (
                <>
                  {pane.indicators.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setHudIndicatorsExpanded(false)}
                      className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/70 border border-slate-700 text-slate-300 hover:text-white"
                    >
                      <span>Sembunyikan indikator</span>
                      <span>▴</span>
                    </button>
                  )}
                  {pane.indicators.map((ind) => (
                    <div
                      key={ind.instanceId}
                      className={`inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono px-2.5 py-1 rounded ${
                        minimalChrome
                          ? 'bg-[#0F172A]/85 border border-slate-700/60'
                          : 'bg-black/70 border border-slate-800/80'
                      } ${
                        ind.visible ? 'text-slate-100' : 'text-slate-500 opacity-60'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: ind.color }} />
                      <button
                        type="button"
                        onClick={() => onEditIndicator(ind)}
                        className="hover:text-amber-300 text-left"
                        title="Edit Indicator Inputs & Style"
                      >
                        {ind.id} ({Object.values(ind.params).join(', ')}{ind.source && ind.source !== 'close' ? `, ${ind.source}` : ''})
                      </button>
                      <button
                        type="button"
                        aria-label={`${ind.visible ? 'Hide' : 'Show'} ${ind.name}`}
                        onClick={() =>
                          onToggleIndicatorVisibility
                            ? onToggleIndicatorVisibility(ind.instanceId)
                            : onUpdatePane({
                                indicators: pane.indicators.map((item) =>
                                  item.instanceId === ind.instanceId ? { ...item, visible: !item.visible } : item
                                ),
                              })
                        }
                        className="text-slate-400 hover:text-white ml-0.5"
                        title={ind.visible ? 'Hide Indicator' : 'Show Indicator'}
                      >
                        {ind.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Configure ${ind.name}`}
                        onClick={() => onEditIndicator(ind)}
                        className="text-slate-400 hover:text-amber-400"
                        title="Indicator Settings"
                      >
                        <Settings2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${ind.name}`}
                        onClick={() => onRemoveIndicator(ind.instanceId)}
                        className="text-slate-400 hover:text-rose-400"
                        title="Remove Indicator"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        {/* TradingView Dual-Line Watermark (Symbol, Timeframe + Full Name) */}
        {chartAppearance.watermarkVisible && !minimalChrome && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center opacity-[0.06] select-none text-center px-4">
            <span className="font-display text-4xl md:text-6xl font-bold tracking-wider text-slate-200">
              {pane.symbol}, {pane.timeframe}
            </span>
            <span className="font-display text-xl md:text-3xl font-semibold text-slate-300 mt-1">
              {inst.name}
            </span>
          </div>
        )}

        <div
          ref={mainContainerRef}
          className="w-full h-full"
          onMouseDown={(e) => {
            canvasDownPxRef.current = { x: e.clientX, y: e.clientY };
          }}
          onClick={(e) => {
            if (
              isCursorMode(activeTool) &&
              !suppressNextSvgClickRef.current &&
              !hasExceededDragThreshold(canvasDownPxRef.current, { x: e.clientX, y: e.clientY }, 4)
            ) {
              selectDrawing(null);
              setAnchorMenuPos(null);
            }
            canvasDownPxRef.current = null;
          }}
        />

        {/* TradingView-style Live Price + Candle Countdown Badge on Right Axis */}
        {displayPrice > 0 && (
          <div
            data-testid={`live-countdown-${pane.symbol}`}
            className="pointer-events-none absolute right-0.5 z-20 min-w-[66px] rounded-xs px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums leading-tight shadow-md border text-center transition-colors duration-150"
            style={{
              top:
                livePriceY !== null
                  ? `${Math.max(12, Math.min(Math.max(36, canvasDims.height - 44), livePriceY - 14))}px`
                  : '48%',
              backgroundColor: priceTagPositive ? '#089981' : '#F23645',
              borderColor: priceTagPositive ? '#10B981' : '#FB7185',
              color: '#FFFFFF',
            }}
          >
            <div>{displayPrice.toLocaleString('en-US', { minimumFractionDigits: inst.decimals, maximumFractionDigits: inst.decimals })}</div>
            <div className="text-[9px] text-white/90 font-semibold">{countdown}</div>
          </div>
        )}

        {/* Volume Profile Overlay */}
        {overlayDiagnostics.volumeProfile.length > 0 && (
          <div className="pointer-events-none absolute right-16 top-4 bottom-8 w-24 flex flex-col justify-between opacity-75">
            {(() => {
              const maxV = Math.max(...overlayDiagnostics.volumeProfile.map((b) => b.volume), 1);
              return [...overlayDiagnostics.volumeProfile].reverse().map((bucket, idx) => (
                <div key={idx} className="flex items-center justify-end h-full">
                  <div
                    className={`h-[70%] ${bucket.isPOC ? 'bg-amber-400/75' : 'bg-cyan-500/35'}`}
                    style={{ width: `${Math.max(4, (bucket.volume / maxV) * 100)}%` }}
                  />
                </div>
              ));
            })()}
          </div>
        )}

        {/* Interactive Drawing & SMC Zone SVG Layer (pointer-events-none in cursor mode so chart pan/zoom works, pointer-events-auto on shapes!) */}
        <svg
          data-testid={`drawing-svg-${pane.symbol}`}
          data-pending-points={pendingPoints.length}
          data-dragging={dragState ? '1' : '0'}
          onClick={handleCanvasClick}
          onDoubleClick={handleSvgDoubleClick}
          onMouseDown={handleSvgMouseDown}
          data-render-tick={renderTick}
          className={`absolute inset-0 w-full h-full z-20 ${
            replaySelectMode
              ? 'pointer-events-auto cursor-col-resize'
              : !isCursorMode(activeTool) && !drawingsLocked
              ? 'pointer-events-auto cursor-crosshair'
              : 'pointer-events-none'
          } ${activeTool === 'dot' ? 'cursor-cell' : activeTool === 'eraser' ? 'cursor-not-allowed' : ''}`}
        >
          {/* Bar Replay Scissors Jump-to-Bar Preview Line */}
          {replaySelectMode && pointerPx && (
            <g className="pointer-events-none">
              <rect
                x={pointerPx.x}
                y={0}
                width={Math.max(0, canvasDims.width - pointerPx.x)}
                height={canvasDims.height}
                fill="rgba(15, 23, 42, 0.48)"
              />
              <line
                x1={pointerPx.x}
                y1={0}
                x2={pointerPx.x}
                y2={canvasDims.height}
                stroke="#2962FF"
                strokeWidth={1.5}
                strokeDasharray="5 3"
              />
            </g>
          )}
          {/* Horizontal / Vertical Cursor Tracking Guides (matching video 00:06-00:18) */}
          {pointerPx && activeTool === 'h_cursor' && (
            <line x1={0} y1={pointerPx.y} x2={canvasDims.width} y2={pointerPx.y} stroke="#94A3B8" strokeWidth={1} strokeDasharray="4 4" />
          )}
          {pointerPx && activeTool === 'v_cursor' && (
            <line x1={pointerPx.x} y1={0} x2={pointerPx.x} y2={canvasDims.height} stroke="#94A3B8" strokeWidth={1} strokeDasharray="4 4" />
          )}

          {/* SMC Order Blocks & FVG Zones */}
          {pane.indicators.some((i) => i.visible && ['ORDER_BLOCKS', 'FVG', 'SUPPLY_DEMAND'].includes(i.id)) &&
            overlayDiagnostics.smc.zones.map((z) => {
              const p1 = projectPoint({ time: z.startTime, price: z.top });
              const p2 = projectPoint({ time: z.endTime, price: z.bottom });
              if (!p1 || !p2) return null;
              const x = Math.min(p1.x, p2.x);
              const y = Math.min(p1.y, p2.y);
              const w = Math.max(24, Math.abs(p2.x - p1.x));
              const h = Math.max(4, Math.abs(p2.y - p1.y));
              return (
                <g key={z.id} className="pointer-events-none">
                  <rect x={x} y={y} width={w} height={h} fill={z.color} stroke={z.kind.includes('BULL') ? chartAppearance.upColor : chartAppearance.downColor} strokeOpacity={0.5} strokeWidth={1} />
                  <text x={x + 4} y={y + 11} fill="#CBD5E1" fontSize="9" fontFamily="JetBrains Mono">
                    {z.label}
                  </text>
                </g>
              );
            })}

          {/* Active Freehand Brush / Highlighter Stroke Preview */}
          {brushPoints.length > 1 && (
            <polyline
              fill="none"
              stroke={getDefaultColorForTool(activeTool)}
              strokeOpacity={activeTool === 'highlighter' ? 0.35 : 0.95}
              strokeWidth={activeTool === 'highlighter' ? 14 : 2}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={brushPoints
                .map(projectPoint)
                .filter((p): p is NonNullable<ReturnType<typeof projectPoint>> => p !== null)
                .map((p) => `${p.x},${p.y}`)
                .join(' ')}
            />
          )}

          {/* Live Ghost Preview while clicking multi-point tools */}
          {ghostPreviewDrawing && (
            <g className="pointer-events-none opacity-80">
              <DrawingSvgRenderer
                drawing={ghostPreviewDrawing}
                isSelected={false}
                isHovered={false}
                isPreview={true}
                activeTool={activeTool}
                drawingsLocked={drawingsLocked}
                inst={inst}
                bars={activeBars}
                canvasWidth={canvasDims.width}
                canvasHeight={canvasDims.height}
                chartAppearance={chartAppearance}
                projectPoint={projectPoint}
                projectPrice={projectPrice}
                onBodyMouseDown={() => {}}
                onHandleMouseDown={() => {}}
                onDoubleClick={() => {}}
              />
            </g>
          )}

          {/* Live Open Portfolio Positions: Lines + Draggable SL/TP Handles */}
          {openSymbolPositions.map((pos) => {
            const entryY = projectPrice(pos.entryPrice);
            const effectiveSl =
              draggingPositionLine?.positionId === pos.id && draggingPositionLine.field === 'stopLoss'
                ? draggingPositionLine.price
                : pos.stopLoss;
            const effectiveTp =
              draggingPositionLine?.positionId === pos.id && draggingPositionLine.field === 'takeProfit'
                ? draggingPositionLine.price
                : pos.takeProfit;
            const slY = effectiveSl > 0 ? projectPrice(effectiveSl) : null;
            const tpY = effectiveTp > 0 ? projectPrice(effectiveTp) : null;
            const slUsd = effectiveSl > 0 ? calculatePositionPnL(pos, effectiveSl) : 0;
            const tpUsd = effectiveTp > 0 ? calculatePositionPnL(pos, effectiveTp) : 0;
            const lineRight = Math.max(120, canvasDims.width - 74);
            const tagX = Math.max(12, lineRight - 430);

            return (
              <g key={pos.id} className="pointer-events-none">
                {tpY !== null && tpY >= 4 && tpY <= canvasDims.height - 4 && (
                  <g>
                    <line
                      x1={0}
                      y1={tpY}
                      x2={lineRight}
                      y2={tpY}
                      stroke="#10B981"
                      strokeWidth={1.3}
                      strokeDasharray="5 3"
                    />
                    <g
                      transform={`translate(${tagX}, ${Math.max(46, Math.min(canvasDims.height - 24, tpY - 10))})`}
                      className="pointer-events-auto cursor-ns-resize"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setDraggingPositionLine({
                          positionId: pos.id,
                          field: 'takeProfit',
                          price: effectiveTp,
                        });
                      }}
                    >
                      <rect width={186} height={20} rx={3} fill="#065F46" stroke="#10B981" strokeWidth={1} />
                      <text x={93} y={13.5} textAnchor="middle" fill="#ECFDF5" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono">
                        TP {effectiveTp.toFixed(inst.decimals)} (+${Math.abs(tpUsd).toFixed(0)}) ⇅
                      </text>
                    </g>
                  </g>
                )}

                {slY !== null && slY >= 4 && slY <= canvasDims.height - 4 && (
                  <g>
                    <line
                      x1={0}
                      y1={slY}
                      x2={lineRight}
                      y2={slY}
                      stroke="#F43F5E"
                      strokeWidth={1.3}
                      strokeDasharray="5 3"
                    />
                    <g
                      transform={`translate(${tagX}, ${Math.max(46, Math.min(canvasDims.height - 24, slY - 10))})`}
                      className="pointer-events-auto cursor-ns-resize"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setDraggingPositionLine({
                          positionId: pos.id,
                          field: 'stopLoss',
                          price: effectiveSl,
                        });
                      }}
                    >
                      <rect width={186} height={20} rx={3} fill="#881337" stroke="#F43F5E" strokeWidth={1} />
                      <text x={93} y={13.5} textAnchor="middle" fill="#FFF1F2" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono">
                        SL {effectiveSl.toFixed(inst.decimals)} (-${Math.abs(slUsd).toFixed(0)}) ⇅
                      </text>
                    </g>
                  </g>
                )}

                {entryY !== null && entryY >= 4 && entryY <= canvasDims.height - 4 && (
                  <line
                    x1={0}
                    y1={entryY}
                    x2={lineRight}
                    y2={entryY}
                    stroke={pos.side === 'LONG' ? '#2962FF' : '#F59E0B'}
                    strokeWidth={1.6}
                  />
                )}
              </g>
            );
          })}

          {/* User Drawing Objects */}
          {symbolDrawings.map((d) => {
            const interactive = isCursorMode(activeTool) || activeTool === 'eraser';
            return (
              <g
                key={d.id}
                className={interactive ? 'pointer-events-auto' : 'pointer-events-none'}
                style={interactive ? undefined : { pointerEvents: 'none' }}
                onContextMenu={(e) => {
                  if (interactive) handleOpenContextMenu(e, d);
                }}
                onMouseEnter={() => {
                  if (interactive) setHoveredDrawingId(d.id);
                }}
                onMouseLeave={() => setHoveredDrawingId((prev) => (prev === d.id ? null : prev))}
              >
                <DrawingSvgRenderer
                  drawing={d}
                  isSelected={selectedDrawingId === d.id}
                  isHovered={hoveredDrawingId === d.id}
                  isPreview={!interactive}
                  activeTool={activeTool}
                  drawingsLocked={drawingsLocked}
                  inst={inst}
                  bars={activeBars}
                  canvasWidth={canvasDims.width}
                  canvasHeight={canvasDims.height}
                  chartAppearance={chartAppearance}
                  projectPoint={projectPoint}
                  projectPrice={projectPrice}
                  onBodyMouseDown={handleDrawingBodyMouseDown}
                  onBodyClick={handleDrawingBodyClick}
                  onHandleMouseDown={handleDrawingHandleMouseDown}
                  onDoubleClick={(drw) => setEditingDrawing(drw)}
                />
              </g>
            );
          })}
        </svg>

        {/* HTML Overlay HUD for Open Positions (collision-free vertical spacing & accessible buttons) */}
        {(() => {
          const usedTops: number[] = [];
          return openSymbolPositions.map((pos) => {
            const rawY = projectPrice(pos.entryPrice);
            if (rawY === null || rawY < 4 || rawY > canvasDims.height - 4) return null;
            let hudTop = Math.max(46, Math.min(canvasDims.height - 32, rawY - 12));
            while (usedTops.some((y) => Math.abs(y - hudTop) < 26) && hudTop + 26 <= canvasDims.height - 28) {
              hudTop += 26;
            }
            usedTops.push(hudTop);
            const livePnl = calculatePositionPnL(pos, displayPrice || pos.entryPrice);
            return (
              <div
                key={`hud-${pos.id}`}
                style={{ top: `${hudTop}px`, right: '78px' }}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute z-30 inline-flex items-center gap-1.5 bg-[#131722]/95 border border-slate-600 rounded px-2 py-0.5 text-[10px] font-mono shadow-lg"
              >
                <span className={pos.side === 'LONG' ? 'text-blue-400 font-bold' : 'text-amber-400 font-bold'}>
                  {pos.side} {pos.lotSize}
                </span>
                <span className={livePnl >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {livePnl >= 0 ? '+' : '-'}${Math.abs(livePnl).toFixed(2)}
                </span>
                <button
                  type="button"
                  aria-label={`Atur SL/TP ${pos.symbol} ${pos.side}`}
                  onClick={() =>
                    setTradeTicket({
                      open: true,
                      side: pos.side,
                      editingPosition: pos,
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-100"
                  title="Atur SL / TP"
                >
                  SL/TP
                </button>
                <button
                  type="button"
                  aria-label={`Tutup posisi ${pos.symbol} ${pos.side}`}
                  onClick={() => void handleClosePositionFromChart(pos)}
                  className="px-1.5 py-0.5 rounded bg-rose-600/85 hover:bg-rose-500 text-white"
                  title="Tutup posisi di harga market"
                >
                  Close
                </button>
              </div>
            );
          });
        })()}

        {/* Interactive Chart Order Entry & SL/TP Ticket */}
        <ChartTradeTicket
          open={Boolean(tradeTicket?.open)}
          symbol={pane.symbol}
          bidPrice={bidPrice}
          askPrice={askPrice}
          initialSide={tradeTicket?.side}
          initialEntryPrice={tradeTicket?.initialEntryPrice}
          initialStopLoss={tradeTicket?.initialStopLoss}
          initialTakeProfit={tradeTicket?.initialTakeProfit}
          editingPosition={tradeTicket?.editingPosition}
          onClose={() => setTradeTicket(null)}
          onSubmitNewOrder={handleOpenNewOrderFromChart}
          onSaveEditPosition={handleSavePositionSlTp}
          onClosePositionNow={handleClosePositionFromChart}
        />

        {/* Inline Promptless Text / Callout Input Overlay */}
        {inlineTextPrompt && (
          <div
            className="absolute z-40 bg-[#1E222D] border border-[#2962FF] rounded-md p-2 shadow-2xl flex items-center gap-1.5"
            style={{
              left: `${Math.max(12, Math.min(canvasDims.width - 240, inlineTextPrompt.screen.x))}px`,
              top: `${Math.max(12, Math.min(canvasDims.height - 60, inlineTextPrompt.screen.y))}px`,
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <input
              type="text"
              autoFocus
              placeholder="Type chart note..."
              value={inlineTextPrompt.value}
              onChange={(e) => setInlineTextPrompt({ ...inlineTextPrompt, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const pts =
                    inlineTextPrompt.tool === 'callout' && pendingPoints.length >= 2
                      ? pendingPoints
                      : [inlineTextPrompt.point];
                  commitNewDrawing(
                    inlineTextPrompt.tool,
                    pts,
                    inlineTextPrompt.value.trim() || 'Note'
                  );
                  setInlineTextPrompt(null);
                } else if (e.key === 'Escape') {
                  setInlineTextPrompt(null);
                  setPendingPoints([]);
                }
              }}
              className="bg-[#131722] border border-slate-600 rounded px-2 py-1 text-xs text-white focus:outline-none w-40"
            />
            <button
              type="button"
              onClick={() => {
                const pts =
                  inlineTextPrompt.tool === 'callout' && pendingPoints.length >= 2
                    ? pendingPoints
                    : [inlineTextPrompt.point];
                commitNewDrawing(
                  inlineTextPrompt.tool,
                  pts,
                  inlineTextPrompt.value.trim() || 'Note'
                );
                setInlineTextPrompt(null);
              }}
              className="px-2 py-1 text-xs font-semibold bg-[#2962FF] text-white rounded"
            >
              Ok
            </button>
          </div>
        )}

        {/* Active Drawing / Replay Select Helper Banner */}
        {replaySelectMode ? (
          <div className={`pointer-events-none absolute bottom-2 z-20 bg-[#1E222D]/95 border border-[#2962FF] text-[#60A5FA] text-[11px] font-mono px-2.5 py-1 rounded shadow-lg ${pane.compareSymbol ? 'left-16' : 'left-3'}`}>
            Replay Select Bar · Click any candle to jump history to that bar
          </div>
        ) : (
          activeTool !== 'cursor' && (
            <div className={`pointer-events-none absolute bottom-2 z-20 bg-[#1E222D]/95 border border-[#2962FF]/50 text-slate-200 text-[11px] font-mono px-2.5 py-1 rounded shadow-lg ${pane.compareSymbol ? 'left-16' : 'left-3'}`}>
              {getToolDisplayName(activeTool)}
              {magnetMode !== 'off' ? ` · Magnet ${magnetMode.toUpperCase()}` : ''}
              {drawingsLocked ? ' · Locked' : ''}
              {pendingPoints.length > 0
                ? ` · Point ${pendingPoints.length}/${getRequiredPointsForTool(activeTool)} (${activeTool === 'path' ? 'double-click to finish' : 'click next point'})`
                : activeTool === 'eraser'
                ? ' · Click any drawing to erase'
                : ' · Click chart to place'}
            </div>
          )
        )}
      </div>

      {/* TradingView Bottom Quick Date Range Strip + Live Clock + % / log / auto */}
      {!compact && (
        <div
          className={`shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 bg-[#0A0E17] font-mono text-slate-400 ${
            minimalChrome ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 sm:px-3 py-1 text-[11px]'
          }`}
        >
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                ['1D', 1],
                ['5D', 5],
                ['1M', 30],
                ['3M', 90],
                ['6M', 180],
                ['YTD', 'YTD'],
                ['1Y', 365],
                ['All', 'ALL'],
              ] as const
            ).map(([label, val]) => (
              <button
                key={label}
                type="button"
                onClick={() => applyRangePreset(val)}
                className="px-1.5 py-0.5 rounded hover:bg-slate-800 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 tabular-nums ml-auto">
            <span className="text-slate-300">{utcClock} UTC</span>
            <span className="text-slate-700">|</span>
            <button
              type="button"
              onClick={() => setScaleMode((m) => (m === 'percent' ? 'normal' : 'percent'))}
              className={`px-1.5 py-0.5 rounded ${
                scaleMode === 'percent' ? 'text-[#2962FF] font-bold bg-[#2962FF]/15' : 'hover:text-slate-100'
              }`}
              title="Percentage Scale"
            >
              %
            </button>
            <button
              type="button"
              onClick={() => setScaleMode((m) => (m === 'log' ? 'normal' : 'log'))}
              className={`px-1.5 py-0.5 rounded ${
                scaleMode === 'log' ? 'text-[#2962FF] font-bold bg-[#2962FF]/15' : 'hover:text-slate-100'
              }`}
              title="Logarithmic Scale"
            >
              log
            </button>
            <button
              type="button"
              onClick={() => setAutoScale((a) => !a)}
              className={`px-1.5 py-0.5 rounded ${
                autoScale ? 'text-[#2962FF] font-bold bg-[#2962FF]/15' : 'hover:text-slate-100'
              }`}
              title="Auto Scale"
            >
              auto
            </button>
          </div>
        </div>
      )}

      {/* Oscillator Sub-Pane */}
      {oscillatorIndicators.length > 0 && (
        <div
          ref={oscWrapperRef}
          className="shrink-0 border-t border-slate-800/90 select-none"
          style={{ backgroundColor: chartAppearance.background }}
        >
          <div
            data-testid="oscillator-header"
            className={`px-3 text-[10px] font-mono text-slate-400 flex items-center justify-between ${
              minimalChrome ? 'py-0.5' : 'py-1'
            }`}
            onMouseDown={(e) => startPanForward(e, oscContainerRef.current)}
            onClickCapture={(e) => {
              if (suppressHudClickRef.current) {
                e.stopPropagation();
                e.preventDefault();
              }
            }}
          >
            <span>
              {oscillatorIndicators[0].name} ({Object.values(oscillatorIndicators[0].params).join(', ')})
            </span>
            <button
              type="button"
              onClick={() => onEditIndicator(oscillatorIndicators[0])}
              className="text-amber-400 hover:underline"
            >
              Edit Oscillator
            </button>
          </div>
          <div ref={oscContainerRef} className="w-full" />
        </div>
      )}

      {/* TradingView Right-Click Context Menu */}
      {contextMenu && (
        <ChartContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          symbol={pane.symbol}
          priceAtCursor={contextMenu.priceAtCursor}
          decimals={inst.decimals}
          drawing={contextMenu.drawing}
          onClose={() => setContextMenu(null)}
          onOpenDrawingSettings={(drw) => setEditingDrawing(drw)}
          onDuplicateDrawing={(drw) => {
            const cloned: DrawingObject = {
              ...drw,
              id: `drw_${Date.now()}_copy`,
              points: drw.points.map((p) => ({
                time: p.time + timeframeToSeconds(pane.timeframe) * 2,
                price: Number((p.price * 1.001).toFixed(inst.decimals)),
              })),
              locked: false,
              createdAt: new Date().toISOString(),
            };
            saveDrawings([...drawings, cloned]);
            selectDrawing(cloned.id);
          }}
          onBringToFront={(id) => saveDrawings(reorderDrawingZOrder(drawings, id, 'front'))}
          onSendToBack={(id) => saveDrawings(reorderDrawingZOrder(drawings, id, 'back'))}
          onToggleLockDrawing={(drw) =>
            saveDrawings(
              drawings.map((d) => (d.id === drw.id ? { ...d, locked: !d.locked } : d))
            )
          }
          onHideDrawing={(drw) =>
            saveDrawings(
              drawings.map((d) => (d.id === drw.id ? { ...d, visible: false } : d))
            )
          }
          onDeleteDrawing={(id) => {
            saveDrawings(drawings.filter((d) => d.id !== id));
            if (selectedDrawingId === id) selectDrawing(null);
          }}
          onResetChartView={() => {
            chartRef.current?.timeScale().fitContent();
            setAutoScale(true);
            setScaleMode('normal');
          }}
          onAddAlertAtPrice={(price) => onQuickAlert(pane.symbol, price)}
          onOpenOrderAtPrice={(side, price) =>
            setTradeTicket({
              open: true,
              side,
              initialEntryPrice: price,
            })
          }
          onOpenObjectTree={() => onOpenObjectTree?.()}
          onOpenChartColors={onOpenColors}
          onRemoveAllDrawings={() => {
            saveDrawings(drawings.filter((d) => d.symbol !== pane.symbol));
            selectDrawing(null);
          }}
        />
      )}

      {/* Full TradingView 4-Tab Drawing Settings Dialog (Style / Text / Coordinates / Visibility) */}
      <DrawingSettingsModal
        drawing={editingDrawing}
        decimals={inst.decimals}
        onClose={() => setEditingDrawing(null)}
        onSave={(updated) =>
          saveDrawings(drawings.map((d) => (d.id === updated.id ? updated : d)))
        }
      />
    </div>
  );
}
