import { calculatePositionPnL } from './analytics';
import type { MarketQuote, PortfolioPosition } from '../types/terminal';

export interface TradingSessionStatus {
  id: 'SYDNEY' | 'TOKYO' | 'LONDON' | 'NEW_YORK';
  label: string;
  open: boolean;
  windowUtc: string;
}

export interface MarketSessionSnapshot {
  sessions: TradingSessionStatus[];
  activeNames: string[];
  overlap: string | null;
  liquidityRegime: 'HIGH' | 'MODERATE' | 'LOW' | 'WEEKEND_CLOSED';
}

function isUtcHourInWindow(hourUtc: number, startUtc: number, endUtc: number): boolean {
  if (startUtc < endUtc) {
    return hourUtc >= startUtc && hourUtc < endUtc;
  }
  return hourUtc >= startUtc || hourUtc < endUtc;
}

export function getActiveTradingSessions(now: Date = new Date()): MarketSessionSnapshot {
  const day = now.getUTCDay(); // 0=Sun .. 6=Sat
  const hourUtc = now.getUTCHours() + now.getUTCMinutes() / 60;

  // FX / Spot market weekend closure: Friday >= 22:00 UTC through Sunday < 22:00 UTC
  const weekendClosed =
    day === 6 ||
    (day === 5 && hourUtc >= 22) ||
    (day === 0 && hourUtc < 22);

  if (weekendClosed) {
    return {
      sessions: [
        { id: 'SYDNEY', label: 'Sydney', open: false, windowUtc: '22:00–07:00 UTC' },
        { id: 'TOKYO', label: 'Tokyo', open: false, windowUtc: '00:00–09:00 UTC' },
        { id: 'LONDON', label: 'London', open: false, windowUtc: '08:00–17:00 UTC' },
        { id: 'NEW_YORK', label: 'New York', open: false, windowUtc: '13:00–22:00 UTC' },
      ],
      activeNames: [],
      overlap: null,
      liquidityRegime: 'WEEKEND_CLOSED',
    };
  }

  const sydneyOpen = isUtcHourInWindow(hourUtc, 22, 7);
  const tokyoOpen = isUtcHourInWindow(hourUtc, 0, 9);
  const londonOpen = isUtcHourInWindow(hourUtc, 8, 17);
  const nyOpen = isUtcHourInWindow(hourUtc, 13, 22);

  const sessions: TradingSessionStatus[] = [
    { id: 'SYDNEY', label: 'Sydney', open: sydneyOpen, windowUtc: '22:00–07:00 UTC' },
    { id: 'TOKYO', label: 'Tokyo', open: tokyoOpen, windowUtc: '00:00–09:00 UTC' },
    { id: 'LONDON', label: 'London', open: londonOpen, windowUtc: '08:00–17:00 UTC' },
    { id: 'NEW_YORK', label: 'New York', open: nyOpen, windowUtc: '13:00–22:00 UTC' },
  ];

  const activeNames = sessions.filter((s) => s.open).map((s) => s.label);
  let overlap: string | null = null;
  if (londonOpen && nyOpen) {
    overlap = 'London + New York';
  } else if (tokyoOpen && londonOpen) {
    overlap = 'Tokyo + London';
  } else if (sydneyOpen && tokyoOpen) {
    overlap = 'Sydney + Tokyo';
  }

  const liquidityRegime: MarketSessionSnapshot['liquidityRegime'] =
    londonOpen && nyOpen
      ? 'HIGH'
      : londonOpen || nyOpen
      ? 'MODERATE'
      : 'LOW';

  return {
    sessions,
    activeNames,
    overlap,
    liquidityRegime,
  };
}

export function getQuoteAgeSeconds(lastUpdated?: string | null, nowMs = Date.now()): number | null {
  if (!lastUpdated) return null;
  const ts = Date.parse(lastUpdated);
  if (!Number.isFinite(ts)) return null;
  return Math.max(0, Math.floor((nowMs - ts) / 1000));
}

export function isQuoteStale(
  lastUpdated?: string | null,
  nowMs = Date.now(),
  thresholdMs = 5000
): boolean {
  if (!lastUpdated) return true;
  const ts = Date.parse(lastUpdated);
  if (!Number.isFinite(ts)) return true;
  return nowMs - ts > thresholdMs;
}

export function computeIntradayVolatilityPct(
  quote?: Pick<MarketQuote, 'price' | 'high24h' | 'low24h'> | null
): number | null {
  if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) return null;
  if (!Number.isFinite(quote.high24h) || !Number.isFinite(quote.low24h)) return null;
  if (quote.high24h <= 0 || quote.low24h <= 0 || quote.high24h < quote.low24h) return null;
  return Number((((quote.high24h - quote.low24h) / quote.price) * 100).toFixed(2));
}

export interface AdvancedPortfolioStats {
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  expectancyUsd: number | null;
  maxDrawdownUsd: number;
  closedTradesCount: number;
  openTradesCount: number;
  avgWinUsd: number | null;
  avgLossUsd: number | null;
}

export function computeAdvancedPortfolioStats(
  positions: PortfolioPosition[],
  quotes: Record<string, MarketQuote>
): AdvancedPortfolioStats {
  const closed = [...positions]
    .filter((p) => p.status === 'CLOSED')
    .sort((a, b) => Date.parse(a.closedAt || a.openedAt) - Date.parse(b.closedAt || b.openedAt));

  const openTradesCount = positions.filter((p) => p.status === 'OPEN').length;

  let grossProfit = 0;
  let grossLoss = 0;
  let winCount = 0;
  let lossCount = 0;

  let runningRealized = 0;
  let peakRealized = 0;
  let maxDrawdownUsd = 0;

  for (const pos of closed) {
    const exitPrice = pos.closePrice ?? quotes[pos.symbol]?.price ?? pos.entryPrice;
    const pnl = calculatePositionPnL(pos, exitPrice);
    if (pnl > 0) {
      grossProfit += pnl;
      winCount += 1;
    } else if (pnl < 0) {
      grossLoss += Math.abs(pnl);
      lossCount += 1;
    }
    runningRealized += pnl;
    if (runningRealized > peakRealized) {
      peakRealized = runningRealized;
    }
    const dd = peakRealized - runningRealized;
    if (dd > maxDrawdownUsd) {
      maxDrawdownUsd = dd;
    }
  }

  grossProfit = Number(grossProfit.toFixed(2));
  grossLoss = Number(grossLoss.toFixed(2));
  maxDrawdownUsd = Number(maxDrawdownUsd.toFixed(2));

  const closedTradesCount = closed.length;
  const netRealized = grossProfit - grossLoss;
  const expectancyUsd =
    closedTradesCount > 0 ? Number((netRealized / closedTradesCount).toFixed(2)) : null;

  const profitFactor =
    grossLoss > 0
      ? Number((grossProfit / grossLoss).toFixed(2))
      : grossProfit > 0
      ? 99.99
      : null;

  const avgWinUsd = winCount > 0 ? Number((grossProfit / winCount).toFixed(2)) : null;
  const avgLossUsd = lossCount > 0 ? Number((grossLoss / lossCount).toFixed(2)) : null;

  return {
    grossProfit,
    grossLoss,
    profitFactor,
    expectancyUsd,
    maxDrawdownUsd,
    closedTradesCount,
    openTradesCount,
    avgWinUsd,
    avgLossUsd,
  };
}
