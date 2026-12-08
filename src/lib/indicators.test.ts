import test from 'node:test';
import assert from 'node:assert/strict';
import type { OHLCVBar } from '../types/terminal';
import {
  calcSMA,
  calcEMA,
  calcRSI,
  calcMACD,
  calcBollingerBands,
  calcATR,
  calcVWAP,
  calcVolumeProfile,
  calcFibonacciLevels,
  detectMarketStructure,
  toHeikinAshi,
  toRenko,
} from './indicators';

function makeBars(count: number, startPrice = 100): OHLCVBar[] {
  const bars: OHLCVBar[] = [];
  let price = startPrice;
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.35) * 2.5 + 0.4;
    const open = price;
    const close = Number((price + wave).toFixed(2));
    const high = Number((Math.max(open, close) + 1.2).toFixed(2));
    const low = Number((Math.min(open, close) - 1.1).toFixed(2));
    bars.push({
      time: 1700000000 + i * 3600,
      open,
      high,
      low,
      close,
      volume: 1000 + i * 25,
    });
    price = close;
  }
  return bars;
}

test('calcSMA computes exact rolling averages', () => {
  const bars: OHLCVBar[] = [10, 20, 30, 40, 50].map((c, idx) => ({
    time: 1000 + idx * 60,
    open: c,
    high: c + 1,
    low: c - 1,
    close: c,
    volume: 100,
  }));
  const sma = calcSMA(bars, 3);
  assert.equal(sma.length, 3);
  assert.equal(sma[0].value, 20);
  assert.equal(sma[1].value, 30);
  assert.equal(sma[2].value, 40);
});

test('calcEMA produces expected length and tracks upward trend', () => {
  const bars = makeBars(40, 2000);
  const ema = calcEMA(bars, 10);
  assert.equal(ema.length, 31);
  assert.ok(ema[ema.length - 1].value > ema[0].value);
});

test('calcRSI remains bounded between 0 and 100', () => {
  const bars = makeBars(60, 100);
  const rsi = calcRSI(bars, 14);
  assert.ok(rsi.length > 30);
  for (const pt of rsi) {
    assert.ok(pt.value >= 0 && pt.value <= 100);
  }
});

test('calcMACD computes macdLine, signalLine, and histogram', () => {
  const bars = makeBars(80, 500);
  const macd = calcMACD(bars, 12, 26, 9);
  assert.ok(macd.macdLine.length > 40);
  assert.ok(macd.signalLine.length > 30);
  assert.equal(macd.signalLine.length, macd.histogram.length);
});

test('calcBollingerBands maintains upper >= basis >= lower invariant', () => {
  const bars = makeBars(50, 2650);
  const bb = calcBollingerBands(bars, 20, 2);
  assert.equal(bb.upper.length, 31);
  for (let i = 0; i < bb.upper.length; i++) {
    assert.ok(bb.upper[i].value >= bb.basis[i].value);
    assert.ok(bb.basis[i].value >= bb.lower[i].value);
  }
});

test('toHeikinAshi and toRenko produce valid monotonic OHLCV bars', () => {
  const bars = makeBars(50, 150);
  const ha = toHeikinAshi(bars);
  assert.equal(ha.length, bars.length);
  for (const b of ha) {
    assert.ok(b.high >= Math.max(b.open, b.close));
    assert.ok(b.low <= Math.min(b.open, b.close));
  }

  const renko = toRenko(bars, 2);
  assert.ok(renko.length > 0);
  for (let i = 1; i < renko.length; i++) {
    assert.ok(renko[i].time > renko[i - 1].time);
  }
});

import {
  getBarSourcePrice,
} from './indicators';

test('calcATR, calcVWAP, calcVolumeProfile, calcFibonacciLevels, and detectMarketStructure run cleanly', () => {
  const bars = makeBars(90, 2500);
  const atr = calcATR(bars, 14);
  assert.ok(atr.length > 0 && atr[0].value > 0);

  const vwap = calcVWAP(bars);
  assert.equal(vwap.length, bars.length);

  const vp = calcVolumeProfile(bars, 16);
  assert.equal(vp.length, 16);
  assert.ok(vp.some((b) => b.isPOC));

  const fib = calcFibonacciLevels(bars, 60);
  assert.ok(fib !== null);
  assert.equal(fib.retracements.length, 7);

  const smc = detectMarketStructure(bars, 3);
  assert.ok(Array.isArray(smc.markers));
  assert.ok(Array.isArray(smc.zones));
});

test('getBarSourcePrice and calcSMA honor TradingView selectable sources', () => {
  const bar: OHLCVBar = { time: 1000, open: 10, high: 16, low: 8, close: 14, volume: 500 };
  assert.equal(getBarSourcePrice(bar, 'hl2'), 12);
  assert.equal(getBarSourcePrice(bar, 'hlc3'), (16 + 8 + 14) / 3);
  assert.equal(getBarSourcePrice(bar, 'ohlc4'), 12);
  const smaHl2 = calcSMA([bar, { time: 1060, open: 12, high: 20, low: 10, close: 18, volume: 600 }], 2, 'hl2');
  assert.equal(smaHl2.length, 1);
  assert.equal(smaHl2[0].value, 13.5);
});

