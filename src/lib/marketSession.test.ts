import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdvancedPortfolioStats,
  computeIntradayVolatilityPct,
  getActiveTradingSessions,
  getQuoteAgeSeconds,
  isQuoteStale,
} from './marketSession';
import type { MarketQuote, PortfolioPosition } from '../types/terminal';

test('getActiveTradingSessions identifies London+NY overlap, low Asia liquidity, and weekend closure', () => {
  // Wednesday 14:30 UTC -> London + New York overlap (HIGH liquidity)
  const overlap = getActiveTradingSessions(new Date('2026-12-16T14:30:00.000Z'));
  assert.equal(overlap.overlap, 'London + New York');
  assert.equal(overlap.liquidityRegime, 'HIGH');
  assert.deepEqual(overlap.activeNames, ['London', 'New York']);

  // Wednesday 04:00 UTC -> Sydney + Tokyo (LOW liquidity)
  const asia = getActiveTradingSessions(new Date('2026-12-16T04:00:00.000Z'));
  assert.equal(asia.overlap, 'Sydney + Tokyo');
  assert.equal(asia.liquidityRegime, 'LOW');

  // Saturday 12:00 UTC -> Weekend closed
  const weekend = getActiveTradingSessions(new Date('2026-12-19T12:00:00.000Z'));
  assert.equal(weekend.liquidityRegime, 'WEEKEND_CLOSED');
  assert.equal(weekend.activeNames.length, 0);
});

test('Quote staleness and intraday volatility helpers evaluate timestamps and 24h range', () => {
  const nowMs = Date.UTC(2026, 11, 18, 12, 0, 10);
  const freshIso = new Date(nowMs - 2000).toISOString();
  const staleIso = new Date(nowMs - 8000).toISOString();

  assert.equal(getQuoteAgeSeconds(freshIso, nowMs), 2);
  assert.equal(isQuoteStale(freshIso, nowMs, 5000), false);
  assert.equal(getQuoteAgeSeconds(staleIso, nowMs), 8);
  assert.equal(isQuoteStale(staleIso, nowMs, 5000), true);
  assert.equal(isQuoteStale(null, nowMs, 5000), true);

  assert.equal(
    computeIntradayVolatilityPct({ price: 2500, high24h: 2550, low24h: 2450 }),
    4
  );
  assert.equal(computeIntradayVolatilityPct(null), null);
});

test('computeAdvancedPortfolioStats computes profit factor, expectancy, and realized peak-to-trough drawdown', () => {
  // XAUUSD contractSize = 100, so lotSize = 0.01 => $1 per $1 price move
  const positions: PortfolioPosition[] = [
    {
      id: 'p1',
      symbol: 'XAUUSD',
      side: 'LONG',
      lotSize: 0.01,
      entryPrice: 2600,
      stopLoss: 2590,
      takeProfit: 2620,
      closePrice: 2610, // +10
      openedAt: '2026-12-16T01:00:00.000Z',
      closedAt: '2026-12-16T02:00:00.000Z',
      status: 'CLOSED',
    },
    {
      id: 'p2',
      symbol: 'XAUUSD',
      side: 'LONG',
      lotSize: 0.01,
      entryPrice: 2610,
      stopLoss: 2600,
      takeProfit: 2630,
      closePrice: 2606, // -4 (drawdown 4)
      openedAt: '2026-12-16T03:00:00.000Z',
      closedAt: '2026-12-16T04:00:00.000Z',
      status: 'CLOSED',
    },
    {
      id: 'p3',
      symbol: 'XAUUSD',
      side: 'LONG',
      lotSize: 0.01,
      entryPrice: 2606,
      stopLoss: 2595,
      takeProfit: 2625,
      closePrice: 2620, // +14 -> total net = +20
      openedAt: '2026-12-16T05:00:00.000Z',
      closedAt: '2026-12-16T06:00:00.000Z',
      status: 'CLOSED',
    },
    {
      id: 'p4',
      symbol: 'EURUSD',
      side: 'LONG',
      lotSize: 0.1,
      entryPrice: 1.08,
      stopLoss: 1.075,
      takeProfit: 1.09,
      openedAt: '2026-12-16T07:00:00.000Z',
      status: 'OPEN',
    },
  ];
  const quotes: Record<string, MarketQuote> = {};

  const stats = computeAdvancedPortfolioStats(positions, quotes);
  assert.equal(stats.closedTradesCount, 3);
  assert.equal(stats.openTradesCount, 1);
  assert.equal(stats.grossProfit, 24);
  assert.equal(stats.grossLoss, 4);
  assert.equal(stats.profitFactor, 6);
  assert.equal(stats.expectancyUsd, 6.67);
  assert.equal(stats.maxDrawdownUsd, 4);
  assert.equal(stats.avgWinUsd, 12);
  assert.equal(stats.avgLossUsd, 4);
});
