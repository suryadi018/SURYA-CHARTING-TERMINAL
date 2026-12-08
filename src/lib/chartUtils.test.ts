import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBarCountdown,
  getBarBucketTime,
  rebaseBarsToSpotPrice,
  snapPriceToBar,
  timeframeToSeconds,
} from './chartUtils';
import type { OHLCVBar } from '../types/terminal';

test('timeframeToSeconds and getBarBucketTime align buckets accurately', () => {
  assert.equal(timeframeToSeconds('15m'), 900);
  assert.equal(timeframeToSeconds('1h'), 3600);
  assert.equal(getBarBucketTime(1700000450, '15m'), 1700000100);
});

test('formatBarCountdown renders TradingView MM:SS and HH:MM:SS remaining times', () => {
  // 9 seconds before next minute boundary
  assert.equal(formatBarCountdown('1m', 51_000), '00:09');
  // 1 hour 15 min 5 sec remaining on 4h bar
  assert.equal(formatBarCountdown('4h', (14400 - 4505) * 1000), '01:15:05');
});

test('snapPriceToBar snaps to closest OHLC point for magnet mode', () => {
  const bar: OHLCVBar = { time: 1000, open: 3760, high: 3772, low: 3755, close: 3768, volume: 100 };
  assert.equal(snapPriceToBar(3771.2, bar), 3772);
  assert.equal(snapPriceToBar(3756.1, bar), 3755);
  assert.equal(snapPriceToBar(3767.4, bar), 3768);
});

test('rebaseBarsToSpotPrice shifts futures bars seamlessly to current spot level', () => {
  const bars: OHLCVBar[] = [
    { time: 100, open: 3780, high: 3790, low: 3775, close: 3787, volume: 10 },
  ];
  const rebased = rebaseBarsToSpotPrice(bars, 3768.5);
  assert.equal(Number(rebased[0].close.toFixed(2)), 3768.5);
  assert.equal(Number((rebased[0].high - rebased[0].low).toFixed(2)), 15);
});
