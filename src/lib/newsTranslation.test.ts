import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isLikelyIndonesianText,
  isNativeIndonesianFeed,
  mergeAndSortRealtimeNews,
} from './newsTranslation';
import type { MacroNewsItem } from '../types/terminal';

test('isNativeIndonesianFeed identifies native Indonesian financial wires accurately', () => {
  assert.equal(isNativeIndonesianFeed('CNBC Indonesia Market'), true);
  assert.equal(isNativeIndonesianFeed('CNN Indonesia Ekonomi'), true);
  assert.equal(isNativeIndonesianFeed('Investing.com ID Forex'), true);
  assert.equal(isNativeIndonesianFeed('Antara Ekonomi'), true);
  assert.equal(isNativeIndonesianFeed('ForexLive Real-Time'), false);
  assert.equal(isNativeIndonesianFeed('Investing.com News'), false);
});

test('isLikelyIndonesianText rejects raw English or half-translated headlines and accepts genuine Indonesian', () => {
  assert.equal(
    isLikelyIndonesianText('The U.S. government has aggressively sought rare earths for AI and defense.'),
    false
  );
  assert.equal(
    isLikelyIndonesianText('Monte Rosa Therapeutics saham backed by H.C. Wainwright on gout trial progress'),
    false
  );
  assert.equal(
    isLikelyIndonesianText('Harga emas melonjak menjelang keputusan suku bunga The Fed saat dolar AS melemah'),
    true
  );
  assert.equal(
    isLikelyIndonesianText('Pertumbuhan tenaga kerja sektor swasta AS melambat menjadi 9.000 per pekan pada akhir November'),
    true
  );
});

test('mergeAndSortRealtimeNews deduplicates titles and orders strictly newest first', () => {
  const base: MacroNewsItem = {
    id: 'a',
    originalTitle: 'Gold jumps on Fed pause',
    indonesianTitle: 'Emas melonjak karena jeda The Fed',
    summary: 'Gold jumps',
    indonesianSummary: 'Emas melonjak',
    source: 'ForexLive Real-Time',
    publishedAt: '2026-12-08T13:20:00.000Z',
    url: 'https://example.com/1',
    category: 'Gold Market',
    urgency: 'HIGH',
  };
  const newer: MacroNewsItem = {
    ...base,
    id: 'b',
    originalTitle: 'Bitcoin rallies above key level',
    indonesianTitle: 'Bitcoin menguat menembus level kunci',
    publishedAt: '2026-12-08T13:30:00.000Z',
  };
  const dupOld: MacroNewsItem = {
    ...base,
    id: 'c',
    publishedAt: '2026-12-08T13:15:00.000Z',
  };
  const sorted = mergeAndSortRealtimeNews([dupOld, base, newer]);
  assert.equal(sorted.length, 2);
  assert.equal(sorted[0].id, 'b');
  assert.equal(sorted[1].id, 'a');
});
