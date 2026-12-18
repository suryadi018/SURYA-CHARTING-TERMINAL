import type {
  DrawingObject,
  DrawingPoint,
  DrawingToolType,
  DrawingVisibility,
  OHLCVBar,
  Timeframe,
} from '../types/terminal';

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface FibLevelDef {
  ratio: number;
  color: string;
}

import type { FibLevelConfig } from '../types/terminal';

export const TRADINGVIEW_FIB_LEVELS: FibLevelDef[] = [
  { ratio: 0, color: '#787B86' },
  { ratio: 0.236, color: '#F44336' },
  { ratio: 0.382, color: '#FF9800' },
  { ratio: 0.5, color: '#4CAF50' },
  { ratio: 0.618, color: '#009688' },
  { ratio: 0.786, color: '#00BCD4' },
  { ratio: 1, color: '#2962FF' },
  { ratio: 1.272, color: '#9C27B0' },
  { ratio: 1.618, color: '#E91E63' },
];

export const DEFAULT_TRADINGVIEW_FIB_SLOTS: FibLevelConfig[] = [
  { enabled: true, ratio: 0, color: '#787B86' },
  { enabled: true, ratio: 0.236, color: '#F23645' },
  { enabled: true, ratio: 0.382, color: '#FF9800' },
  { enabled: true, ratio: 0.5, color: '#4CAF50' },
  { enabled: true, ratio: 0.618, color: '#089981' },
  { enabled: true, ratio: 0.786, color: '#0097A7' },
  { enabled: true, ratio: 1, color: '#787B86' },
  { enabled: true, ratio: 1.618, color: '#2962FF' },
  { enabled: false, ratio: 2.618, color: '#801922' },
  { enabled: false, ratio: 1.2, color: '#9C27B0' },
  { enabled: false, ratio: 4.236, color: '#880E4F' },
  { enabled: false, ratio: -0.2, color: '#FF9800' },
  { enabled: false, ratio: 1.414, color: '#B22833' },
  { enabled: false, ratio: 2.272, color: '#9C6B14' },
  { enabled: false, ratio: 2.414, color: '#388E3C' },
  { enabled: false, ratio: 2, color: '#00796B' },
  { enabled: false, ratio: 3, color: '#00838F' },
  { enabled: false, ratio: 3.272, color: '#5D606B' },
  { enabled: false, ratio: 3.414, color: '#1976D2' },
  { enabled: false, ratio: 4, color: '#B22833' },
  { enabled: false, ratio: 4.272, color: '#7B1FA2' },
  { enabled: false, ratio: 4.414, color: '#AD1457' },
  { enabled: false, ratio: 4.618, color: '#9C6B14' },
  { enabled: false, ratio: 4.764, color: '#00796B' },
];

export const TRADINGVIEW_COLOR_PALETTE: string[] = [
  '#FFFFFF', '#D1D4DC', '#B2B5BE', '#9598A1', '#787B86', '#5D606B', '#434651', '#2A2E39', '#131722', '#000000',
  '#F23645', '#FF9800', '#FFEB3B', '#4CAF50', '#089981', '#00BCD4', '#2962FF', '#673AB7', '#9C27B0', '#E91E63',
  '#FCCBCD', '#FFE0B2', '#FFF9C4', '#C8E6C9', '#B2DFDB', '#B2EBF2', '#BBDEFB', '#D1C4E9', '#E1BEE7', '#F8BBD0',
  '#F77C80', '#FFB74D', '#FFF176', '#81C784', '#4DB6AC', '#4DD0E1', '#64B5F6', '#9575CD', '#BA68C8', '#F06292',
  '#B22833', '#F57C00', '#FBC02D', '#388E3C', '#00796B', '#0097A7', '#1976D2', '#512DA8', '#7B1FA2', '#C2185B',
  '#801922', '#E65100', '#F57F17', '#1B5E20', '#004D40', '#006064', '#0D47A1', '#311B92', '#4A148C', '#880E4F',
];

export const DEFAULT_DRAWING_VISIBILITY: DrawingVisibility = {
  seconds: true,
  minutes: true,
  hours: true,
  days: true,
  weeks: true,
  months: true,
};

export function isCursorMode(tool: DrawingToolType): boolean {
  return (
    tool === 'cursor' ||
    tool === 'dot' ||
    tool === 'arrow_cursor' ||
    tool === 'h_cursor' ||
    tool === 'v_cursor' ||
    tool === 'eraser'
  );
}

export function getRequiredPointsForTool(tool: DrawingToolType): number {
  switch (tool) {
    case 'horizontal':
    case 'horizontal_ray':
    case 'vertical':
    case 'cross_line':
    case 'text':
    case 'price_label':
    case 'emoji':
    case 'long_position':
    case 'short_position':
      return 1;
    case 'parallel_channel':
    case 'fib_extension':
    case 'pitchfork':
    case 'triangle':
      return 3;
    case 'elliott_abc':
      return 4;
    case 'xabcd':
    case 'head_shoulders':
      return 5;
    case 'elliott_impulse':
      return 6;
    case 'path':
      return 99; // finished on double-click or Escape
    default:
      return 2;
  }
}

export function isDrawingVisibleOnTimeframe(drawing: DrawingObject, timeframe: Timeframe): boolean {
  if (drawing.visible === false) return false;
  const vis = drawing.visibility;
  if (!vis) return true;
  if (timeframe.endsWith('s')) return vis.seconds;
  if (timeframe.endsWith('m')) return vis.minutes;
  if (timeframe.endsWith('h')) return vis.hours;
  if (timeframe === '1D') return vis.days;
  if (timeframe === '1W') return vis.weeks;
  if (timeframe === '1M') return vis.months;
  return true;
}

const WEEK_SEC = 604800;
// Epoch 0 (1970-01-01 00:00:00 UTC) is Thursday -> Fri 22:00 UTC = +165600s, Sun 22:00 UTC = +338400s
const WEEKEND_OPEN_OFFSET = 165600;
const WEEKEND_CLOSE_OFFSET = 338400;
const WEEKEND_SPAN_SEC = WEEKEND_CLOSE_OFFSET - WEEKEND_OPEN_OFFSET; // 48h

export function hasMarketWeekendGaps(bars: OHLCVBar[]): boolean {
  for (let i = 1; i < bars.length; i++) {
    if (bars[i].time - bars[i - 1].time >= 36 * 3600) {
      return true;
    }
  }
  return false;
}

function countWeekendClosureOverlap(startSec: number, endSec: number): number {
  if (endSec <= startSec) return 0;
  const firstWeek = Math.floor(startSec / WEEK_SEC) - 1;
  const lastWeek = Math.floor(endSec / WEEK_SEC);
  if (lastWeek - firstWeek > 260) {
    return Math.round(((endSec - startSec) / WEEK_SEC) * WEEKEND_SPAN_SEC);
  }
  let closed = 0;
  for (let w = firstWeek; w <= lastWeek; w++) {
    const wStart = w * WEEK_SEC + WEEKEND_OPEN_OFFSET;
    const wEnd = w * WEEK_SEC + WEEKEND_CLOSE_OFFSET;
    const ovStart = Math.max(startSec, wStart);
    const ovEnd = Math.min(endSec, wEnd);
    if (ovEnd > ovStart) closed += ovEnd - ovStart;
  }
  return closed;
}

function computeActiveMarketDiff(fromSec: number, toSec: number, skipWeekends: boolean): number {
  const raw = toSec - fromSec;
  if (!skipWeekends || raw === 0) return raw;
  if (raw > 0) {
    return Math.max(0, raw - countWeekendClosureOverlap(fromSec, toSec));
  }
  return -Math.max(0, -raw - countWeekendClosureOverlap(toSec, fromSec));
}

function addActiveMarketSeconds(startSec: number, activeDeltaSec: number, skipWeekends: boolean): number {
  if (!skipWeekends || activeDeltaSec === 0) return startSec + activeDeltaSec;
  let remaining = Math.abs(activeDeltaSec);
  const dir = activeDeltaSec >= 0 ? 1 : -1;
  let cursor = startSec;
  let guard = 0;
  while (remaining > 0.5 && guard < 260) {
    guard++;
    const weekBase = Math.floor(cursor / WEEK_SEC) * WEEK_SEC;
    const off = cursor - weekBase;
    if (dir > 0) {
      const gapStart = weekBase + (off >= WEEKEND_CLOSE_OFFSET ? WEEK_SEC + WEEKEND_OPEN_OFFSET : WEEKEND_OPEN_OFFSET);
      const gapEnd = gapStart + WEEKEND_SPAN_SEC;
      if (cursor >= gapStart && cursor < gapEnd) {
        cursor = gapEnd;
        continue;
      }
      const avail = gapStart - cursor;
      if (remaining <= avail) return cursor + remaining;
      remaining -= avail;
      cursor = gapEnd;
    } else {
      const gapEnd = weekBase + (off <= WEEKEND_OPEN_OFFSET ? -WEEK_SEC + WEEKEND_CLOSE_OFFSET : WEEKEND_CLOSE_OFFSET);
      const gapStart = gapEnd - WEEKEND_SPAN_SEC;
      if (cursor > gapStart && cursor <= gapEnd) {
        cursor = gapStart;
        continue;
      }
      const avail = cursor - gapEnd;
      if (remaining <= avail) return cursor - remaining;
      remaining -= avail;
      cursor = gapStart;
    }
  }
  return cursor + dir * remaining;
}

export function logicalToUnixTime(
  logical: number,
  bars: OHLCVBar[],
  tfSeconds: number
): number {
  const step = Math.max(1, tfSeconds);
  if (bars.length === 0) return Math.floor(Date.now() / 1000);
  const skipWeekends = step < 86400 && hasMarketWeekendGaps(bars);
  if (bars.length === 1 || logical <= 0) {
    return Math.round(addActiveMarketSeconds(bars[0].time, logical * step, skipWeekends));
  }
  const lastIdx = bars.length - 1;
  if (logical >= lastIdx) {
    return Math.round(addActiveMarketSeconds(bars[lastIdx].time, (logical - lastIdx) * step, skipWeekends));
  }
  const lowIdx = Math.floor(logical);
  const highIdx = Math.min(lastIdx, lowIdx + 1);
  const frac = logical - lowIdx;
  const t0 = bars[lowIdx].time;
  const t1 = bars[highIdx].time;
  if (t1 - t0 > step * 1.6) {
    return Math.round(t0 + Math.min(step - 1, frac * step));
  }
  return Math.round(t0 + (t1 - t0) * frac);
}

export function unixTimeToLogical(
  unixSec: number,
  bars: OHLCVBar[],
  tfSeconds: number
): number {
  const step = Math.max(1, tfSeconds);
  if (bars.length === 0) return 0;
  const skipWeekends = step < 86400 && hasMarketWeekendGaps(bars);
  if (bars.length === 1 || unixSec <= bars[0].time) {
    return computeActiveMarketDiff(bars[0].time, unixSec, skipWeekends) / step;
  }
  const lastIdx = bars.length - 1;
  if (unixSec >= bars[lastIdx].time) {
    return lastIdx + computeActiveMarketDiff(bars[lastIdx].time, unixSec, skipWeekends) / step;
  }
  // Binary search bracketing bars
  let lo = 0;
  let hi = lastIdx;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (bars[mid].time <= unixSec) lo = mid;
    else hi = mid;
  }
  const t0 = bars[lo].time;
  const t1 = bars[hi].time;
  if (unixSec === t0) return lo;
  if (t1 <= t0) return lo;
  const gap = t1 - t0;
  if (gap > step * 1.6) {
    // Timestamp inside a higher-TF bar right before a weekend/session closure belongs to bar `lo`
    if (unixSec < t0 + step) {
      return lo + Math.min(0.95, (unixSec - t0) / step);
    }
    if (t1 - unixSec < step * 0.5) {
      return hi - Math.min(0.25, (t1 - unixSec) / step);
    }
    return lo + 0.5 + 0.4 * ((unixSec - (t0 + step)) / Math.max(1, gap - step));
  }
  return lo + (unixSec - t0) / gap;
}

export function findNearestBar(
  bars: OHLCVBar[],
  unixSec: number,
  maxDistanceSec = Infinity
): OHLCVBar | null {
  if (bars.length === 0) return null;
  let lo = 0;
  let hi = bars.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (bars[mid].time <= unixSec) lo = mid;
    else hi = mid;
  }
  const dLo = Math.abs(bars[lo].time - unixSec);
  const dHi = Math.abs(bars[hi].time - unixSec);
  const best = dHi < dLo ? bars[hi] : bars[lo];
  return Math.abs(best.time - unixSec) <= maxDistanceSec ? best : null;
}

export interface TimeframeViewportSnapshot {
  symbol: string;
  fromTime: number;
  toTime: number;
  atLiveEdge: boolean;
}

export function computeCrossTimeframeViewportRange(
  bars: OHLCVBar[],
  tfSeconds: number,
  prevView: TimeframeViewportSnapshot | null,
  currentSymbol: string
): { from: number; to: number } {
  const len = bars.length;
  if (len === 0) return { from: 0, to: 150 };
  const defaultSpan = Math.min(len, 150);
  if (!prevView || prevView.symbol !== currentSymbol) {
    return { from: Math.max(0, len - defaultSpan), to: len + 8 };
  }

  const fromLog = unixTimeToLogical(prevView.fromTime, bars, tfSeconds);
  const toLog = unixTimeToLogical(prevView.toTime, bars, tfSeconds);
  const rawSpan = Math.round(toLog - fromLog);
  const maxSpanAllowed = Math.max(240, len);
  const spanBars = Math.min(Math.max(len, 60), Math.max(70, Math.min(maxSpanAllowed, rawSpan > 12 ? rawSpan : defaultSpan)));

  if (prevView.atLiveEdge) {
    return {
      from: Math.max(0, len - Math.min(len, spanBars)),
      to: len + 8,
    };
  }

  const centerLog = (fromLog + toLog) / 2;
  const clampedCenter = Math.max(0, Math.min(len - 1, centerLog));
  const half = spanBars / 2;
  return {
    from: clampedCenter - half,
    to: clampedCenter + half,
  };
}

export function getCircleRadiusPx(p0: ScreenPoint, p1: ScreenPoint): number {
  return Math.max(10, Math.hypot(p1.x - p0.x, p1.y - p0.y));
}

export function computeExtendedLineEndpoints(
  p1: ScreenPoint,
  p2: ScreenPoint,
  width: number,
  height: number,
  extendLeft: boolean,
  extendRight: boolean
): { a: ScreenPoint; b: ScreenPoint } {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return { a: p1, b: p2 };

  const ux = dx / len;
  const uy = dy / len;
  const maxSpan = Math.hypot(width, height) * 2.5;

  const a = extendLeft
    ? { x: p1.x - ux * maxSpan, y: p1.y - uy * maxSpan }
    : p1;
  const b = extendRight
    ? { x: p2.x + ux * maxSpan, y: p2.y + uy * maxSpan }
    : p2;

  return { a, b };
}

export function formatDurationCompact(secondsDiff: number): string {
  const abs = Math.max(0, Math.round(Math.abs(secondsDiff)));
  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  if (mins > 0) return `${mins}m`;
  return `${abs}s`;
}

export function computeRangeStats(
  p1: DrawingPoint,
  p2: DrawingPoint,
  bars: OHLCVBar[],
  screenP1?: ScreenPoint | null,
  screenP2?: ScreenPoint | null
): {
  priceDiff: number;
  pctChange: number;
  barCount: number;
  durationLabel: string;
  angleDeg: number;
  pixelDist: number;
} {
  const priceDiff = p2.price - p1.price;
  const pctChange = p1.price !== 0 ? (priceDiff / Math.abs(p1.price)) * 100 : 0;
  const minT = Math.min(p1.time, p2.time);
  const maxT = Math.max(p1.time, p2.time);
  const barCount = bars.filter((b) => b.time >= minT && b.time <= maxT).length;
  const durationLabel = formatDurationCompact(maxT - minT);

  let angleDeg = 0;
  let pixelDist = 0;
  if (screenP1 && screenP2) {
    const dx = screenP2.x - screenP1.x;
    const dy = -(screenP2.y - screenP1.y); // screen Y grows downward
    angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    pixelDist = Math.hypot(dx, dy);
  }

  return { priceDiff, pctChange, barCount, durationLabel, angleDeg, pixelDist };
}

export function computePositionMetrics(
  type: 'long_position' | 'short_position',
  entry: DrawingPoint,
  tp: DrawingPoint,
  sl: DrawingPoint,
  riskAmount = 1000
): {
  tpDiff: number;
  tpPct: number;
  slDiff: number;
  slPct: number;
  rr: number;
  targetAmount: number;
  stopAmount: number;
} {
  const isLong = type === 'long_position';
  const tpDiff = isLong ? tp.price - entry.price : entry.price - tp.price;
  const slDiff = isLong ? entry.price - sl.price : sl.price - entry.price;
  const safeEntry = Math.max(0.000001, Math.abs(entry.price));
  const tpPct = (tpDiff / safeEntry) * 100;
  const slPct = (slDiff / safeEntry) * 100;
  const rr = slDiff > 0 ? tpDiff / slDiff : 0;
  const stopAmount = riskAmount;
  const targetAmount = rr > 0 ? riskAmount * rr : 0;

  return {
    tpDiff,
    tpPct,
    slDiff,
    slPct,
    rr,
    targetAmount,
    stopAmount,
  };
}

export function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export function hitTestDrawing(
  drawing: DrawingObject,
  px: number,
  py: number,
  projectPoint: (pt: DrawingPoint) => ScreenPoint | null,
  canvasWidth: number,
  canvasHeight: number
): { hit: boolean; handleIndex: number } {
  const projected = drawing.points.map(projectPoint);
  // First check control handles (tolerance 11px)
  for (let i = 0; i < projected.length; i++) {
    const sp = projected[i];
    if (sp && Math.hypot(px - sp.x, py - sp.y) <= 11) {
      return { hit: true, handleIndex: i };
    }
  }

  const p0 = projected[0];
  const p1 = projected[1];
  if (!p0) return { hit: false, handleIndex: -1 };

  const tol = 9;
  switch (drawing.type) {
    case 'horizontal':
      return { hit: Math.abs(py - p0.y) <= tol, handleIndex: -1 };
    case 'horizontal_ray':
      return { hit: Math.abs(py - p0.y) <= tol && px >= p0.x - tol, handleIndex: -1 };
    case 'vertical':
      return { hit: Math.abs(px - p0.x) <= tol, handleIndex: -1 };
    case 'cross_line':
      return { hit: Math.abs(py - p0.y) <= tol || Math.abs(px - p0.x) <= tol, handleIndex: -1 };
    case 'text':
    case 'callout':
    case 'price_label':
    case 'emoji':
      return { hit: Math.abs(px - p0.x) <= 75 && Math.abs(py - p0.y) <= 24, handleIndex: -1 };
    case 'rectangle':
    case 'price_range':
    case 'date_range':
    case 'date_price_range':
    case 'measure': {
      if (!p1) return { hit: false, handleIndex: -1 };
      const minX = Math.min(p0.x, p1.x) - 6;
      const maxX = Math.max(p0.x, p1.x) + 6;
      const minY = Math.min(p0.y, p1.y) - 6;
      const maxY = Math.max(p0.y, p1.y) + 6;
      return { hit: px >= minX && px <= maxX && py >= minY && py <= maxY, handleIndex: -1 };
    }
    case 'long_position':
    case 'short_position': {
      const tp = projected[1];
      const sl = projected[2];
      if (!tp || !sl) return { hit: false, handleIndex: -1 };
      const rightX = p0.x + Math.max(24, Math.abs(tp.x - p0.x));
      const minX = Math.min(p0.x, rightX) - 6;
      const maxX = Math.max(p0.x, rightX) + 6;
      const minY = Math.min(p0.y, tp.y, sl.y) - 6;
      const maxY = Math.max(p0.y, tp.y, sl.y) + 6;
      return { hit: px >= minX && px <= maxX && py >= minY && py <= maxY, handleIndex: -1 };
    }
    case 'circle':
    case 'ellipse': {
      if (!p1) return { hit: false, handleIndex: -1 };
      const rx = drawing.type === 'circle' ? getCircleRadiusPx(p0, p1) : Math.max(10, Math.abs(p1.x - p0.x));
      const ry = drawing.type === 'circle' ? rx : Math.max(10, Math.abs(p1.y - p0.y));
      const norm = ((px - p0.x) ** 2) / (rx ** 2) + ((py - p0.y) ** 2) / (ry ** 2);
      return { hit: norm <= 1.25, handleIndex: -1 };
    }
    case 'ray':
    case 'extended_line':
    case 'trendline':
    case 'info_line':
    case 'trend_angle':
    case 'arrow': {
      if (!p1) return { hit: false, handleIndex: -1 };
      const extL = drawing.extendLeft || drawing.type === 'extended_line';
      const extR = drawing.extendRight || drawing.type === 'ray' || drawing.type === 'extended_line';
      const { a, b } = computeExtendedLineEndpoints(p0, p1, canvasWidth, canvasHeight, extL, extR);
      return { hit: pointToSegmentDistance(px, py, a.x, a.y, b.x, b.y) <= tol, handleIndex: -1 };
    }
    case 'fibonacci': {
      if (!p1) return { hit: false, handleIndex: -1 };
      const minX = Math.min(p0.x, p1.x) - 10;
      const maxX = Math.max(p0.x, p1.x) + 10;
      const minY = Math.min(p0.y, p1.y) - 10;
      const maxY = Math.max(p0.y, p1.y) + 10;
      return { hit: px >= minX && px <= maxX && py >= minY && py <= maxY, handleIndex: -1 };
    }
    default: {
      // Polyline hit test for brush, highlighter, path, elliott waves, xabcd, triangle, pitchfork, channel
      for (let i = 0; i < projected.length - 1; i++) {
        const a = projected[i];
        const b = projected[i + 1];
        if (a && b && pointToSegmentDistance(px, py, a.x, a.y, b.x, b.y) <= tol) {
          return { hit: true, handleIndex: -1 };
        }
      }
      return { hit: false, handleIndex: -1 };
    }
  }
}

export function getToolDisplayName(tool: DrawingToolType): string {
  const labels: Record<DrawingToolType, string> = {
    cursor: 'Cross',
    dot: 'Dot Cursor',
    arrow_cursor: 'Arrow Cursor',
    h_cursor: 'Horizontal Cursor',
    v_cursor: 'Vertical Cursor',
    eraser: 'Eraser',
    trendline: 'Trend Line',
    ray: 'Ray',
    info_line: 'Info Line',
    extended_line: 'Extended Line',
    trend_angle: 'Trend Angle',
    horizontal: 'Horizontal Line',
    horizontal_ray: 'Horizontal Ray',
    vertical: 'Vertical Line',
    cross_line: 'Cross Line',
    parallel_channel: 'Parallel Channel',
    fibonacci: 'Fib Retracement',
    fib_extension: 'Trend-Based Fib Extension',
    fib_timezone: 'Fib Time Zone',
    pitchfork: 'Pitchfork',
    xabcd: 'XABCD Pattern',
    elliott_impulse: 'Elliott Impulse Wave (12345)',
    elliott_abc: 'Elliott Correction Wave (ABC)',
    head_shoulders: 'Head and Shoulders',
    long_position: 'Long Position',
    short_position: 'Short Position',
    price_range: 'Price Range',
    date_range: 'Date Range',
    date_price_range: 'Date and Price Range',
    brush: 'Brush',
    highlighter: 'Highlighter',
    rectangle: 'Rectangle',
    circle: 'Circle',
    ellipse: 'Ellipse',
    triangle: 'Triangle',
    arrow: 'Arrow',
    path: 'Path',
    text: 'Text',
    callout: 'Callout',
    price_label: 'Price Label',
    emoji: 'Sticker / Marker',
    measure: 'Measure',
  };
  return labels[tool] || tool;
}

export function getDefaultColorForTool(tool: DrawingToolType): string {
  if (tool === 'highlighter') return '#FFEB3B';
  if (tool === 'rectangle') return '#FF9800';
  if (tool === 'fibonacci' || tool === 'fib_extension' || tool === 'fib_timezone') return '#787B86';
  if (tool === 'long_position') return '#089981';
  if (tool === 'short_position') return '#F23645';
  if (tool === 'date_price_range' || tool === 'price_range' || tool === 'date_range') return '#2962FF';
  if (tool === 'text' || tool === 'callout' || tool === 'price_label') return '#2962FF';
  return '#2962FF';
}

export const DEFAULT_FAVORITE_TOOLS: DrawingToolType[] = [
  'trendline',
  'horizontal',
  'fibonacci',
  'rectangle',
  'long_position',
  'short_position',
  'text',
  'measure',
];

/**
 * TradingView Shift-snap: constrains pointer segment from anchor to nearest 45-degree increment (0, 45, 90, ...).
 */
export function snapScreenPointShift(
  anchor: ScreenPoint,
  current: ScreenPoint
): ScreenPoint {
  const dx = current.x - anchor.x;
  const dy = current.y - anchor.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return current;
  const angle = Math.atan2(dy, dx);
  const snapStep = Math.PI / 4; // 45 degrees
  const snappedAngle = Math.round(angle / snapStep) * snapStep;
  return {
    x: anchor.x + Math.cos(snappedAngle) * dist,
    y: anchor.y + Math.sin(snappedAngle) * dist,
  };
}

/**
 * Reorders a drawing to the top ('front') or bottom ('back') of the render stack.
 */
export function reorderDrawingZOrder(
  drawings: DrawingObject[],
  drawingId: string,
  direction: 'front' | 'back'
): DrawingObject[] {
  const target = drawings.find((d) => d.id === drawingId);
  if (!target) return drawings;
  const rest = drawings.filter((d) => d.id !== drawingId);
  return direction === 'front' ? [...rest, target] : [target, ...rest];
}

/**
 * TradingView Weak vs Strong Magnet snap:
 * - 'strong': always glues to closest OHLC of bar
 * - 'weak': glues only if pixel distance <= thresholdPx (18px) or price proximity within 35% of bar range
 * - 'off': returns raw price untouched
 */
export function resolveMagnetSnap(
  price: number,
  bar: OHLCVBar | null,
  mode: 'off' | 'weak' | 'strong',
  pointerY?: number,
  priceToCoord?: (p: number) => number | null,
  thresholdPx = 18
): number {
  if (mode === 'off' || !bar) return price;
  const candidates = [bar.open, bar.high, bar.low, bar.close];
  let best = candidates[0];
  let bestDiff = Math.abs(price - best);
  for (let i = 1; i < candidates.length; i++) {
    const diff = Math.abs(price - candidates[i]);
    if (diff < bestDiff) {
      best = candidates[i];
      bestDiff = diff;
    }
  }
  if (mode === 'strong') return best;

  // Weak magnet checks pixel proximity when available, else normalized candle range
  if (typeof pointerY === 'number' && priceToCoord) {
    const targetY = priceToCoord(best);
    if (targetY !== null && Number.isFinite(targetY)) {
      return Math.abs(targetY - pointerY) <= thresholdPx ? best : price;
    }
  }
  const barRange = Math.max(bar.high - bar.low, Math.abs(bar.close) * 0.001);
  return bestDiff <= barRange * 0.35 ? best : price;
}

export function hasExceededDragThreshold(
  start: ScreenPoint | null,
  current: ScreenPoint,
  thresholdPx = 5
): boolean {
  if (!start) return false;
  return Math.hypot(current.x - start.x, current.y - start.y) >= thresholdPx;
}

export function supportsPressDragDraw(tool: DrawingToolType): boolean {
  if (isCursorMode(tool)) return false;
  if (tool === 'brush' || tool === 'highlighter') return false;
  if (tool === 'long_position' || tool === 'short_position') return false;
  return getRequiredPointsForTool(tool) === 2;
}

export function parseFibRatioInput(raw: string, fallback = 0): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized || normalized === '-' || normalized === '.' || normalized === '-.') {
    return fallback;
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : fallback;
}

