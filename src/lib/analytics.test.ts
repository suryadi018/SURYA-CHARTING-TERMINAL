import test from 'node:test';
import assert from 'node:assert/strict';
import type { MarketQuote, PortfolioPosition } from '../types/terminal';
import {
  calculateRiskReward,
  calculatePositionPnL,
  calculatePortfolioSummary,
  calculatePearsonCorrelation,
  computeMacroSentiment,
  formatTimeInZone,
  getCountdownText,
} from './analytics';

test('calculateRiskReward computes accurate R:R for LONG and SHORT', () => {
  assert.equal(calculateRiskReward('LONG', 2600, 2580, 2660), 3);
  assert.equal(calculateRiskReward('SHORT', 1.1000, 1.1050, 1.0900), 2);
  assert.equal(calculateRiskReward('LONG', 100, 105, 110), 0); // Invalid SL above entry
});

test('calculatePositionPnL and calculatePortfolioSummary compute realized/unrealized PnL and win rate', () => {
  const quotes: Record<string, MarketQuote> = {
    XAUUSD: {
      symbol: 'XAUUSD',
      name: 'Gold Spot',
      assetClass: 'COMMODITIES',
      price: 2650,
      bid: 2649.8,
      ask: 2650.2,
      spread: 0.4,
      change: 12,
      changePercent: 0.45,
      high24h: 2655,
      low24h: 2630,
      volume: 10000,
      marketOpen: true,
      source: 'Test',
      feedStatus: 'LIVE_POLL',
      lastUpdated: new Date().toISOString(),
      decimals: 2,
    },
  };

  const positions: PortfolioPosition[] = [
    {
      id: '1',
      symbol: 'XAUUSD',
      side: 'LONG',
      entryPrice: 2600,
      stopLoss: 2580,
      takeProfit: 2640,
      lotSize: 0.1,
      status: 'CLOSED',
      closePrice: 2640,
      openedAt: '2026-12-01T10:00:00Z',
      closedAt: '2026-12-01T15:00:00Z',
    },
    {
      id: '2',
      symbol: 'XAUUSD',
      side: 'LONG',
      entryPrice: 2640,
      stopLoss: 2620,
      takeProfit: 2680,
      lotSize: 0.1,
      status: 'OPEN',
      openedAt: '2026-12-02T10:00:00Z',
    },
  ];

  // 40 * 0.1 * 100 = +400 realized; 10 * 0.1 * 100 = +100 unrealized
  assert.equal(calculatePositionPnL(positions[0], 2650), 400);
  assert.equal(calculatePositionPnL(positions[1], 2650), 100);

  const summary = calculatePortfolioSummary(positions, quotes, 10000);
  assert.equal(summary.totalRealizedPnL, 400);
  assert.equal(summary.totalUnrealizedPnL, 100);
  assert.equal(summary.netPnL, 500);
  assert.equal(summary.winRate, 100);
  assert.equal(summary.equityCurve.length, 3);
});

test('calculatePearsonCorrelation distinguishes positive and inverse series', () => {
  assert.equal(calculatePearsonCorrelation([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]), 1);
  assert.equal(calculatePearsonCorrelation([1, 2, 3, 4, 5], [10, 8, 6, 4, 2]), -1);
});

test('computeMacroSentiment derives regime from macro quotes', () => {
  const quotes: Record<string, MarketQuote> = {
    DXY: { symbol: 'DXY', changePercent: -0.4, price: 103 } as MarketQuote,
    XAUUSD: { symbol: 'XAUUSD', changePercent: 0.9, price: 2650 } as MarketQuote,
    SPX500: { symbol: 'SPX500', changePercent: 0.6, price: 6050 } as MarketQuote,
    VIX: { symbol: 'VIX', changePercent: -3.0, price: 13.8 } as MarketQuote,
    US10Y: { symbol: 'US10Y', changePercent: -0.8, price: 4.15 } as MarketQuote,
    US02Y: { symbol: 'US02Y', changePercent: -0.5, price: 4.05 } as MarketQuote,
  };
  const s = computeMacroSentiment(quotes);
  assert.equal(s.regime, 'RISK ON');
  assert.equal(s.goldSentiment, 'Bullish');
  assert.equal(s.yieldCurveSpread, 0.1);
});

test('formatTimeInZone formats WIB (UTC+7) and countdown computes cleanly', () => {
  const wib = formatTimeInZone('2026-12-07T13:30:00Z', 'Asia/Jakarta');
  assert.equal(wib, '20:30');
  assert.equal(getCountdownText('2026-12-07T14:00:00Z', new Date('2026-12-07T13:00:00Z').getTime()), '1h 0m 0s');
});
