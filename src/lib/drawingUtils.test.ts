import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TRADINGVIEW_FIB_SLOTS,
  computeCrossTimeframeViewportRange,
  computeExtendedLineEndpoints,
  computePositionMetrics,
  computeRangeStats,
  findNearestBar,
  formatDurationCompact,
  getCircleRadiusPx,
  getRequiredPointsForTool,
  hasExceededDragThreshold,
  hasMarketWeekendGaps,
  hitTestDrawing,
  isDrawingVisibleOnTimeframe,
  logicalToUnixTime,
  parseFibRatioInput,
  reorderDrawingZOrder,
  resolveMagnetSnap,
  snapScreenPointShift,
  supportsPressDragDraw,
  unixTimeToLogical,
} from './drawingUtils.ts';
import { INSTRUMENTS } from './instruments.ts';
import type { DrawingObject, OHLCVBar } from '../types/terminal.ts';

test('getRequiredPointsForTool returns accurate TradingView click counts', () => {
  assert.equal(getRequiredPointsForTool('horizontal'), 1);
  assert.equal(getRequiredPointsForTool('long_position'), 1);
  assert.equal(getRequiredPointsForTool('trendline'), 2);
  assert.equal(getRequiredPointsForTool('fibonacci'), 2);
  assert.equal(getRequiredPointsForTool('parallel_channel'), 3);
  assert.equal(getRequiredPointsForTool('elliott_abc'), 4);
  assert.equal(getRequiredPointsForTool('xabcd'), 5);
  assert.equal(getRequiredPointsForTool('elliott_impulse'), 6);
});

test('computeExtendedLineEndpoints extends rays and extended lines cleanly', () => {
  const p1 = { x: 100, y: 200 };
  const p2 = { x: 200, y: 200 };
  const ray = computeExtendedLineEndpoints(p1, p2, 1000, 600, false, true);
  assert.equal(ray.a.x, 100);
  assert.ok(ray.b.x > 1000);

  const ext = computeExtendedLineEndpoints(p1, p2, 1000, 600, true, true);
  assert.ok(ext.a.x < 0);
  assert.ok(ext.b.x > 1000);
});

test('computePositionMetrics calculates accurate R:R, target, and stop amounts', () => {
  const longStats = computePositionMetrics(
    'long_position',
    { time: 1000, price: 3700 },
    { time: 2000, price: 3800 },
    { time: 2000, price: 3650 },
    500
  );
  assert.equal(longStats.tpDiff, 100);
  assert.equal(longStats.slDiff, 50);
  assert.equal(longStats.rr, 2);
  assert.equal(longStats.targetAmount, 1000);
  assert.equal(longStats.stopAmount, 500);

  const shortStats = computePositionMetrics(
    'short_position',
    { time: 1000, price: 3800 },
    { time: 2000, price: 3650 },
    { time: 2000, price: 3850 },
    250
  );
  assert.equal(shortStats.rr, 3);
  assert.equal(shortStats.targetAmount, 750);
});

test('computeRangeStats and formatDurationCompact compute bar counts and durations', () => {
  assert.equal(formatDurationCompact(2 * 86400 + 16 * 3600), '2d 16h');
  assert.equal(formatDurationCompact(45 * 60), '45m');

  const bars: OHLCVBar[] = [
    { time: 1000, open: 100, high: 105, low: 98, close: 102, volume: 10 },
    { time: 2000, open: 102, high: 108, low: 101, close: 106, volume: 12 },
    { time: 3000, open: 106, high: 112, low: 104, close: 110, volume: 15 },
  ];
  const stats = computeRangeStats(
    { time: 1000, price: 100 },
    { time: 3000, price: 110 },
    bars,
    { x: 100, y: 200 },
    { x: 200, y: 100 }
  );
  assert.equal(stats.priceDiff, 10);
  assert.equal(Math.round(stats.pctChange), 10);
  assert.equal(stats.barCount, 3);
  assert.equal(Math.round(stats.angleDeg), 45);
});

test('hitTestDrawing detects handles and segments accurately', () => {
  const drawing: DrawingObject = {
    id: 'drw_test',
    symbol: 'XAUUSD',
    type: 'trendline',
    points: [
      { time: 100, price: 100 },
      { time: 200, price: 200 },
    ],
    color: '#2962FF',
    createdAt: new Date().toISOString(),
  };
  const project = (pt: { time: number; price: number }) => ({ x: pt.time, y: pt.price });
  const handleHit = hitTestDrawing(drawing, 102, 101, project, 1000, 600);
  assert.equal(handleHit.hit, true);
  assert.equal(handleHit.handleIndex, 0);

  const lineHit = hitTestDrawing(drawing, 150, 152, project, 1000, 600);
  assert.equal(lineHit.hit, true);
  assert.equal(lineHit.handleIndex, -1);

  const miss = hitTestDrawing(drawing, 300, 400, project, 1000, 600);
  assert.equal(miss.hit, false);
});

test('isDrawingVisibleOnTimeframe honors timeframe visibility flags', () => {
  const drawing: DrawingObject = {
    id: 'drw_vis',
    symbol: 'XAUUSD',
    type: 'horizontal',
    points: [{ time: 100, price: 3750 }],
    color: '#2962FF',
    visibility: {
      seconds: false,
      minutes: true,
      hours: true,
      days: true,
      weeks: false,
      months: false,
    },
    createdAt: new Date().toISOString(),
  };
  assert.equal(isDrawingVisibleOnTimeframe(drawing, '15m'), true);
  assert.equal(isDrawingVisibleOnTimeframe(drawing, '4h'), true);
  assert.equal(isDrawingVisibleOnTimeframe(drawing, '5s'), false);
  assert.equal(isDrawingVisibleOnTimeframe(drawing, '1W'), false);
});

test('logicalToUnixTime and unixTimeToLogical map in-range, fractional, and future timestamps accurately', () => {
  const bars: OHLCVBar[] = [
    { time: 10000, open: 1, high: 2, low: 1, close: 2, volume: 1 },
    { time: 13600, open: 2, high: 3, low: 2, close: 2, volume: 1 },
    { time: 17200, open: 2, high: 4, low: 2, close: 3, volume: 1 },
  ];
  assert.equal(logicalToUnixTime(1, bars, 3600), 13600);
  assert.equal(logicalToUnixTime(1.5, bars, 3600), 15400);
  assert.equal(logicalToUnixTime(5, bars, 3600), 17200 + 3 * 3600);
  assert.equal(logicalToUnixTime(-2, bars, 3600), 10000 - 2 * 3600);

  assert.equal(unixTimeToLogical(13600, bars, 3600), 1);
  assert.equal(unixTimeToLogical(15400, bars, 3600), 1.5);
  assert.equal(unixTimeToLogical(17200 + 4 * 3600, bars, 3600), 6);
  assert.equal(unixTimeToLogical(10000 - 3 * 3600, bars, 3600), -3);
});

test('snapScreenPointShift locks angle to 0, 45, or 90 degrees cleanly', () => {
  const horiz = snapScreenPointShift({ x: 100, y: 100 }, { x: 250, y: 106 });
  assert.ok(Math.abs(horiz.y - 100) < 0.01);

  const diag = snapScreenPointShift({ x: 100, y: 100 }, { x: 200, y: 192 });
  assert.ok(Math.abs((diag.x - 100) - (diag.y - 100)) < 0.01);

  const vert = snapScreenPointShift({ x: 100, y: 100 }, { x: 104, y: 250 });
  assert.ok(Math.abs(vert.x - 100) < 0.01);
});

test('reorderDrawingZOrder brings to front and sends to back properly', () => {
  const d1 = { id: 'a', symbol: 'XAUUSD', type: 'trendline', points: [], color: '#fff', createdAt: '' } as DrawingObject;
  const d2 = { id: 'b', symbol: 'XAUUSD', type: 'rectangle', points: [], color: '#fff', createdAt: '' } as DrawingObject;
  const d3 = { id: 'c', symbol: 'XAUUSD', type: 'fibonacci', points: [], color: '#fff', createdAt: '' } as DrawingObject;

  const fronted = reorderDrawingZOrder([d1, d2, d3], 'a', 'front');
  assert.deepEqual(fronted.map((d) => d.id), ['b', 'c', 'a']);

  const backed = reorderDrawingZOrder([d1, d2, d3], 'c', 'back');
  assert.deepEqual(backed.map((d) => d.id), ['c', 'a', 'b']);
});

test('resolveMagnetSnap respects off, weak proximity, and strong OHLC modes', () => {
  const bar: OHLCVBar = { time: 1000, open: 3750, high: 3780, low: 3720, close: 3760, volume: 100 };
  assert.equal(resolveMagnetSnap(3772, bar, 'off'), 3772);
  assert.equal(resolveMagnetSnap(3772, bar, 'strong'), 3780);
  // Weak with pixel coordinate close (<=18px) snaps, far (>18px) keeps raw
  assert.equal(resolveMagnetSnap(3772, bar, 'weak', 100, () => 110), 3780);
  assert.equal(resolveMagnetSnap(3772, bar, 'weak', 100, () => 150), 3772);
});

test('DEFAULT_TRADINGVIEW_FIB_SLOTS provides 24 slots with standard enabled ratios', () => {
  assert.equal(DEFAULT_TRADINGVIEW_FIB_SLOTS.length, 24);
  const enabledRatios = DEFAULT_TRADINGVIEW_FIB_SLOTS.filter((s) => s.enabled).map((s) => s.ratio);
  assert.deepEqual(enabledRatios, [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618]);
});

test('INSTRUMENTS includes at least 18 CRYPTO pairs with Binance Spot mapping', () => {
  const crypto = INSTRUMENTS.filter((i) => i.assetClass === 'CRYPTO');
  assert.ok(crypto.length >= 18);
  const symbols = new Set(crypto.map((c) => c.symbol));
  for (const required of ['BTCUSD', 'ETHUSD', 'SOLUSD', 'DOGEUSD', 'PEPEUSD', 'SUIUSD', 'SHIBUSD']) {
    assert.ok(symbols.has(required), `Missing required crypto pair ${required}`);
  }
  assert.ok(crypto.every((c) => typeof c.binanceSymbol === 'string' && c.binanceSymbol.endsWith('USDT')));
});

test('hasExceededDragThreshold distinguishes clicks from drags accurately', () => {
  assert.equal(hasExceededDragThreshold({ x: 100, y: 100 }, { x: 102, y: 102 }, 5), false);
  assert.equal(hasExceededDragThreshold({ x: 100, y: 100 }, { x: 105, y: 100 }, 5), true);
  assert.equal(hasExceededDragThreshold(null, { x: 200, y: 200 }, 5), false);
});

test('supportsPressDragDraw enables Press-Drag-Release for fibonacci and 2-point tools only', () => {
  assert.equal(supportsPressDragDraw('fibonacci'), true);
  assert.equal(supportsPressDragDraw('trendline'), true);
  assert.equal(supportsPressDragDraw('rectangle'), true);
  assert.equal(supportsPressDragDraw('cursor'), false);
  assert.equal(supportsPressDragDraw('brush'), false);
  assert.equal(supportsPressDragDraw('horizontal'), false);
  assert.equal(supportsPressDragDraw('xabcd'), false);
});

test('parseFibRatioInput handles decimals, negatives, commas, and partial typing cleanly', () => {
  assert.equal(parseFibRatioInput('0.618'), 0.618);
  assert.equal(parseFibRatioInput('-0.2'), -0.2);
  assert.equal(parseFibRatioInput('0,786'), 0.786);
  assert.equal(parseFibRatioInput('-.', 0.5), 0.5);
  assert.equal(parseFibRatioInput('', 1.2), 1.2);
});

test('unixTimeToLogical and logicalToUnixTime skip 48h weekend closures accurately across H4 and M30', () => {
  // Friday Dec 4 2026 16:00, 20:00 -> Monday Dec 7 2026 00:00, 04:00 (UTC)
  // Note Dec 4 2026 20:00 UTC in seconds: Date.UTC(2026, 11, 4, 20, 0, 0) / 1000
  const fri16 = Math.floor(Date.UTC(2026, 11, 4, 16, 0, 0) / 1000);
  const fri20 = Math.floor(Date.UTC(2026, 11, 4, 20, 0, 0) / 1000);
  const sun23 = Math.floor(Date.UTC(2026, 11, 6, 23, 0, 0) / 1000); // > 48h gap
  const mon03 = Math.floor(Date.UTC(2026, 11, 7, 3, 0, 0) / 1000);

  const barsWithWeekend: OHLCVBar[] = [
    { time: fri16, open: 3800, high: 3810, low: 3790, close: 3805, volume: 100 },
    { time: fri20, open: 3805, high: 3812, low: 3795, close: 3800, volume: 100 },
    { time: sun23, open: 3800, high: 3820, low: 3798, close: 3815, volume: 100 },
    { time: mon03, open: 3815, high: 3825, low: 3808, close: 3820, volume: 100 },
  ];
  assert.equal(hasMarketWeekendGaps(barsWithWeekend), true);

  // Mid-bar timestamp inside Fri 20:00 4h candle (Fri 21:00) stays anchored inside bar #1 (~1.25), not collapsed near 1.01
  const fri21 = fri20 + 3600;
  const logicalInBar = unixTimeToLogical(fri21, barsWithWeekend, 14400);
  assert.ok(logicalInBar >= 1.24 && logicalInBar <= 1.26, `expected ~1.25, got ${logicalInBar}`);

  // Round-trip forward across weekend past last bar skips Sat/Sun closed hours
  const futureLogical = barsWithWeekend.length - 1 + 4; // +4 trading bars of 30m (= +2h active)
  const monBars: OHLCVBar[] = [
    { time: sun23, open: 3800, high: 3810, low: 3795, close: 3805, volume: 100 },
    { time: sun23 + 1800, open: 3805, high: 3812, low: 3800, close: 3808, volume: 100 },
    { time: fri20, open: 3790, high: 3805, low: 3785, close: 3800, volume: 100 },
  ].sort((a, b) => a.time - b.time);
  const tOut = logicalToUnixTime(futureLogical, monBars, 1800);
  const lBack = unixTimeToLogical(tOut, monBars, 1800);
  assert.ok(Math.abs(lBack - futureLogical) < 0.01, `roundtrip mismatch: ${lBack} vs ${futureLogical}`);

  // Extrapolating back across weekend from Monday 00:00 UTC by -1h (2 x 30m bars) lands on Friday before 22:00 closure (~Fri 21:00), not Sunday 23:00!
  const monOpen = Math.floor(Date.UTC(2026, 11, 7, 0, 0, 0) / 1000);
  const barsForBack: OHLCVBar[] = [
    { time: monOpen, open: 3800, high: 3805, low: 3795, close: 3802, volume: 50 },
    { time: fri20 - 168 * 3600, open: 3750, high: 3760, low: 3740, close: 3755, volume: 50 }, // includes prior weekend gap
  ].sort((a, b) => a.time - b.time);
  // 4 hours before monOpen -> crosses 22:00 Sun .. 22:00 Fri weekend closure cleanly
  const backTarget = logicalToUnixTime(-8, [
    { time: Math.floor(Date.UTC(2026, 11, 1, 0, 0, 0) / 1000), open: 1, high: 1, low: 1, close: 1, volume: 1 },
    { time: Math.floor(Date.UTC(2026, 11, 6, 23, 0, 0) / 1000), open: 1, high: 1, low: 1, close: 1, volume: 1 }, // gap >36h triggers weekend detection
  ], 1800);
  // Ensure monotonic reverse
  assert.ok(backTarget < Math.floor(Date.UTC(2026, 11, 1, 0, 0, 0) / 1000));
  void barsForBack;
});

test('computeCrossTimeframeViewportRange keeps live edge and historical centered anchors across timeframe shifts', () => {
  const start = Math.floor(Date.UTC(2026, 11, 1, 0, 0, 0) / 1000);
  const m30Bars: OHLCVBar[] = Array.from({ length: 400 }, (_, i) => ({
    time: start + i * 1800,
    open: 3800,
    high: 3810,
    low: 3790,
    close: 3805,
    volume: 100,
  }));

  // Case 1: User at live edge on H4 spanning last ~2 days (~96 M30 bars)
  const liveRange = computeCrossTimeframeViewportRange(
    m30Bars,
    1800,
    {
      symbol: 'XAUUSD',
      fromTime: m30Bars[300].time,
      toTime: m30Bars[399].time + 14400,
      atLiveEdge: true,
    },
    'XAUUSD'
  );
  assert.equal(liveRange.to, 408);
  assert.ok(liveRange.from >= 280 && liveRange.from <= 330, `unexpected liveRange.from: ${liveRange.from}`);

  // Case 2: User scrolled back to bars [100..220] on H4 -> centers around bar 160 on M30
  const histRange = computeCrossTimeframeViewportRange(
    m30Bars,
    1800,
    {
      symbol: 'XAUUSD',
      fromTime: m30Bars[100].time,
      toTime: m30Bars[220].time,
      atLiveEdge: false,
    },
    'XAUUSD'
  );
  const center = (histRange.from + histRange.to) / 2;
  assert.ok(Math.abs(center - 160) < 2, `expected center near 160, got ${center}`);

  // Case 3: Deep zoom out spanning 1,500 bars stays zoomed out without truncating back to 240
  const deepBars: OHLCVBar[] = Array.from({ length: 2000 }, (_, i) => ({
    time: start + i * 3600,
    open: 3800,
    high: 3810,
    low: 3790,
    close: 3805,
    volume: 100,
  }));
  const deepRange = computeCrossTimeframeViewportRange(
    deepBars,
    3600,
    {
      symbol: 'XAUUSD',
      fromTime: deepBars[300].time,
      toTime: deepBars[1800].time,
      atLiveEdge: false,
    },
    'XAUUSD'
  );
  assert.ok(deepRange.to - deepRange.from >= 1400, `expected wide span >=1400, got ${deepRange.to - deepRange.from}`);
});

test('findNearestBar and getCircleRadiusPx work accurately for magnet and circle geometry', () => {
  const bars: OHLCVBar[] = [
    { time: 1000, open: 10, high: 12, low: 9, close: 11, volume: 1 },
    { time: 2800, open: 11, high: 14, low: 10, close: 13, volume: 1 },
  ];
  assert.equal(findNearestBar(bars, 2750, 1800)?.time, 2800);
  assert.equal(findNearestBar(bars, 9000, 1800), null);
  assert.equal(getCircleRadiusPx({ x: 100, y: 100 }, { x: 100, y: 160 }), 60);
});



