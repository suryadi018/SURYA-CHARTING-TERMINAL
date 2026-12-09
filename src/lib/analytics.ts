import type { MarketQuote, PortfolioPosition } from '../types/terminal';
import { getInstrument } from './instruments';

export function calculateRiskReward(
  side: 'LONG' | 'SHORT',
  entry: number,
  stopLoss: number,
  takeProfit: number
): number {
  const risk = side === 'LONG' ? entry - stopLoss : stopLoss - entry;
  const reward = side === 'LONG' ? takeProfit - entry : entry - takeProfit;
  if (risk <= 0 || reward <= 0) return 0;
  return Number((reward / risk).toFixed(2));
}

export function calculatePositionPnL(
  pos: PortfolioPosition,
  currentPrice: number
): number {
  const exit = pos.status === 'CLOSED' && pos.closePrice !== undefined ? pos.closePrice : currentPrice;
  const inst = getInstrument(pos.symbol);
  const diff = pos.side === 'LONG' ? exit - pos.entryPrice : pos.entryPrice - exit;
  // Standard FX/Commodity/Crypto contract sizing scaled realistically
  let multiplier = inst.contractSize;
  if (pos.symbol === 'USDJPY') {
    multiplier = inst.contractSize / Math.max(1, exit);
  }
  const pnl = diff * pos.lotSize * multiplier;
  return Number(pnl.toFixed(2));
}

export interface PortfolioSummary {
  totalRealizedPnL: number;
  totalUnrealizedPnL: number;
  netPnL: number;
  winRate: number;
  totalTrades: number;
  openTrades: number;
  closedTrades: number;
  avgRiskReward: number;
  equityCurve: { label: string; equity: number }[];
}

export function calculatePortfolioSummary(
  positions: PortfolioPosition[],
  quotes: Record<string, MarketQuote>,
  initialCapital = 100000
): PortfolioSummary {
  let totalRealizedPnL = 0;
  let totalUnrealizedPnL = 0;
  let wins = 0;
  let closedTrades = 0;
  let openTrades = 0;
  let rrSum = 0;

  const sorted = [...positions].sort(
    (a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime()
  );

  const equityCurve: { label: string; equity: number }[] = [{ label: 'Start', equity: initialCapital }];
  let runningEquity = initialCapital;

  for (const pos of sorted) {
    const current = quotes[pos.symbol]?.price ?? pos.entryPrice;
    const pnl = calculatePositionPnL(pos, current);
    rrSum += calculateRiskReward(pos.side, pos.entryPrice, pos.stopLoss, pos.takeProfit);

    if (pos.status === 'CLOSED') {
      closedTrades++;
      totalRealizedPnL += pnl;
      if (pnl > 0) wins++;
      runningEquity += pnl;
      equityCurve.push({
        label: `${pos.symbol} (${pos.side})`,
        equity: Number(runningEquity.toFixed(2)),
      });
    } else {
      openTrades++;
      totalUnrealizedPnL += pnl;
    }
  }

  if (openTrades > 0) {
    equityCurve.push({
      label: 'Live Open MtM',
      equity: Number((runningEquity + totalUnrealizedPnL).toFixed(2)),
    });
  }

  return {
    totalRealizedPnL: Number(totalRealizedPnL.toFixed(2)),
    totalUnrealizedPnL: Number(totalUnrealizedPnL.toFixed(2)),
    netPnL: Number((totalRealizedPnL + totalUnrealizedPnL).toFixed(2)),
    winRate: closedTrades > 0 ? Number(((wins / closedTrades) * 100).toFixed(1)) : 0,
    totalTrades: positions.length,
    openTrades,
    closedTrades,
    avgRiskReward: positions.length > 0 ? Number((rrSum / positions.length).toFixed(2)) : 0,
    equityCurve,
  };
}

export function calculatePearsonCorrelation(seriesA: number[], seriesB: number[]): number {
  const n = Math.min(seriesA.length, seriesB.length);
  if (n < 3) return 0;
  const a = seriesA.slice(-n);
  const b = seriesB.slice(-n);
  const meanA = a.reduce((acc, v) => acc + v, 0) / n;
  const meanB = b.reduce((acc, v) => acc + v, 0) / n;

  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const den = Math.sqrt(denA * denB);
  if (den === 0) return 0;
  return Number((num / den).toFixed(2));
}

export interface MacroSentimentResult {
  regime: 'RISK ON' | 'RISK OFF' | 'NEUTRAL / ROTATION';
  usdStrength: 'Strong Bullish' | 'Moderately Bullish' | 'Neutral' | 'Weak / Bearish';
  goldSentiment: 'Bullish' | 'Neutral' | 'Bearish';
  bondSentiment: 'Yields Rising (Hawkish)' | 'Yields Falling (Dovish)' | 'Stable';
  equitySentiment: 'Risk-Seeking' | 'Cautious' | 'Defensive';
  volatilityCondition: 'Low (<15)' | 'Normal (15-22)' | 'Elevated (>22)';
  yieldCurveSpread: number;
}

export function computeMacroSentiment(quotes: Record<string, MarketQuote>): MacroSentimentResult {
  const dxyChg = quotes.DXY?.changePercent ?? 0;
  const xauChg = quotes.XAUUSD?.changePercent ?? 0;
  const spxChg = quotes.SPX500?.changePercent ?? 0;
  const vix = quotes.VIX?.price ?? 16.5;
  const us10y = quotes.US10Y?.price ?? 4.2;
  const us10yChg = quotes.US10Y?.changePercent ?? 0;
  const us02y = quotes.US02Y?.price ?? 4.1;
  const yieldCurveSpread = Number((us10y - us02y).toFixed(3));

  let regime: MacroSentimentResult['regime'] = 'NEUTRAL / ROTATION';
  if (spxChg > 0.25 && vix < 20) regime = 'RISK ON';
  else if (spxChg < -0.35 || vix > 22) regime = 'RISK OFF';

  let usdStrength: MacroSentimentResult['usdStrength'] = 'Neutral';
  if (dxyChg > 0.35) usdStrength = 'Strong Bullish';
  else if (dxyChg > 0.1) usdStrength = 'Moderately Bullish';
  else if (dxyChg < -0.15) usdStrength = 'Weak / Bearish';

  let goldSentiment: MacroSentimentResult['goldSentiment'] = 'Neutral';
  if (xauChg > 0.2 || (dxyChg < 0 && us10yChg < 0)) goldSentiment = 'Bullish';
  else if (xauChg < -0.25 && dxyChg > 0.2) goldSentiment = 'Bearish';

  let bondSentiment: MacroSentimentResult['bondSentiment'] = 'Stable';
  if (us10yChg > 0.5) bondSentiment = 'Yields Rising (Hawkish)';
  else if (us10yChg < -0.5) bondSentiment = 'Yields Falling (Dovish)';

  let equitySentiment: MacroSentimentResult['equitySentiment'] = 'Cautious';
  if (spxChg > 0.2 && vix < 18) equitySentiment = 'Risk-Seeking';
  else if (spxChg < -0.3 || vix > 23) equitySentiment = 'Defensive';

  let volatilityCondition: MacroSentimentResult['volatilityCondition'] = 'Normal (15-22)';
  if (vix < 15) volatilityCondition = 'Low (<15)';
  else if (vix > 22) volatilityCondition = 'Elevated (>22)';

  return {
    regime,
    usdStrength,
    goldSentiment,
    bondSentiment,
    equitySentiment,
    volatilityCondition,
    yieldCurveSpread,
  };
}

export function formatTimeInZone(isoDate: string, timeZone = 'Asia/Jakarta'): string {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return isoDate;
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return isoDate;
  }
}

export function formatTimeWithSecondsInZone(isoDate: string, timeZone = 'Asia/Jakarta'): string {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return isoDate;
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return isoDate;
  }
}

export function formatDateInZone(isoDate: string, timeZone = 'Asia/Jakarta'): string {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return isoDate;
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return isoDate;
  }
}

export function getCountdownText(targetIso: string, nowMs = Date.now()): string {
  const diffMs = new Date(targetIso).getTime() - nowMs;
  if (Number.isNaN(diffMs)) return '--';
  if (diffMs <= 0) return 'Released';
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  return `${mins}m ${secs}s`;
}

export function formatDayKeyInZone(isoDate: string, timeZone = 'Asia/Jakarta'): string {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  } catch {
    return isoDate.slice(0, 10);
  }
}

export interface DailyPortfolioRecap {
  dateKey: string;
  dateLabel: string;
  todayRealizedPnL: number;
  todayGrossProfit: number;
  todayGrossLoss: number;
  openFloatingPnL: number;
  todayNetPnL: number;
  todayOpenedCount: number;
  todayClosedCount: number;
  todayWins: number;
  todayLosses: number;
  todayWinRate: number;
  status: 'PROFIT' | 'LOSS' | 'BREAKEVEN';
}

export function calculateDailyPortfolioRecap(
  positions: PortfolioPosition[],
  quotes: Record<string, MarketQuote>,
  timeZone = 'Asia/Jakarta',
  nowIso = new Date().toISOString()
): DailyPortfolioRecap {
  const dateKey = formatDayKeyInZone(nowIso, timeZone);
  const dateLabel = formatDateInZone(nowIso, timeZone);

  let todayRealizedPnL = 0;
  let todayGrossProfit = 0;
  let todayGrossLoss = 0;
  let openFloatingPnL = 0;
  let todayOpenedCount = 0;
  let todayClosedCount = 0;
  let todayWins = 0;
  let todayLosses = 0;

  for (const pos of positions) {
    const openedDay = formatDayKeyInZone(pos.openedAt, timeZone);
    if (openedDay === dateKey) {
      todayOpenedCount += 1;
    }

    const current = quotes[pos.symbol]?.price ?? pos.entryPrice;
    const pnl = calculatePositionPnL(pos, current);

    if (pos.status === 'OPEN') {
      openFloatingPnL += pnl;
    } else {
      const closedDay = formatDayKeyInZone(pos.closedAt || pos.openedAt, timeZone);
      if (closedDay === dateKey) {
        todayClosedCount += 1;
        todayRealizedPnL += pnl;
        if (pnl > 0) {
          todayWins += 1;
          todayGrossProfit += pnl;
        } else if (pnl < 0) {
          todayLosses += 1;
          todayGrossLoss += pnl;
        }
      }
    }
  }

  const realizedRounded = Number(todayRealizedPnL.toFixed(2));
  const floatingRounded = Number(openFloatingPnL.toFixed(2));
  const netRounded = Number((realizedRounded + floatingRounded).toFixed(2));
  const status: DailyPortfolioRecap['status'] =
    netRounded > 0 ? 'PROFIT' : netRounded < 0 ? 'LOSS' : 'BREAKEVEN';

  return {
    dateKey,
    dateLabel,
    todayRealizedPnL: realizedRounded,
    todayGrossProfit: Number(todayGrossProfit.toFixed(2)),
    todayGrossLoss: Number(todayGrossLoss.toFixed(2)),
    openFloatingPnL: floatingRounded,
    todayNetPnL: netRounded,
    todayOpenedCount,
    todayClosedCount,
    todayWins,
    todayLosses,
    todayWinRate:
      todayClosedCount > 0 ? Number(((todayWins / todayClosedCount) * 100).toFixed(1)) : 0,
    status,
  };
}

export function evaluatePositionSlTpTrigger(
  pos: PortfolioPosition,
  currentPrice: number
): { reason: 'TP' | 'SL'; closePrice: number } | null {
  if (pos.status !== 'OPEN' || !Number.isFinite(currentPrice) || currentPrice <= 0) {
    return null;
  }
  if (pos.id.startsWith('pos_demo_')) {
    return null;
  }
  if (pos.side === 'LONG') {
    if (pos.takeProfit > pos.entryPrice && currentPrice >= pos.takeProfit) {
      return { reason: 'TP', closePrice: pos.takeProfit };
    }
    if (pos.stopLoss > 0 && pos.stopLoss < pos.entryPrice && currentPrice <= pos.stopLoss) {
      return { reason: 'SL', closePrice: pos.stopLoss };
    }
  } else {
    if (pos.takeProfit > 0 && pos.takeProfit < pos.entryPrice && currentPrice <= pos.takeProfit) {
      return { reason: 'TP', closePrice: pos.takeProfit };
    }
    if (pos.stopLoss > pos.entryPrice && currentPrice >= pos.stopLoss) {
      return { reason: 'SL', closePrice: pos.stopLoss };
    }
  }
  return null;
}

export function computeDefaultOrderLevels(
  symbol: string,
  side: 'LONG' | 'SHORT',
  entryPrice: number
): { stopLoss: number; takeProfit: number } {
  const inst = getInstrument(symbol);
  if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
    return { stopLoss: 0, takeProfit: 0 };
  }
  const riskDist = Math.max(entryPrice * 0.004, inst.pipSize * 20);
  const rewardDist = riskDist * 2;
  const sl = side === 'LONG' ? entryPrice - riskDist : entryPrice + riskDist;
  const tp = side === 'LONG' ? entryPrice + rewardDist : Math.max(inst.pipSize, entryPrice - rewardDist);
  return {
    stopLoss: Number(Math.max(0, sl).toFixed(inst.decimals)),
    takeProfit: Number(Math.max(0, tp).toFixed(inst.decimals)),
  };
}

export function validateTradeOrder(input: {
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  lotSize: number;
}): string | null {
  const { side, entryPrice, stopLoss, takeProfit, lotSize } = input;
  if (!Number.isFinite(lotSize) || lotSize <= 0) {
    return 'Lot Size harus lebih besar dari 0.';
  }
  if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
    return 'Harga Entry harus lebih besar dari 0.';
  }
  if (!Number.isFinite(stopLoss) || stopLoss <= 0) {
    return 'Stop Loss (SL) harus diisi dengan angka positif.';
  }
  if (!Number.isFinite(takeProfit) || takeProfit <= 0) {
    return 'Take Profit (TP) harus diisi dengan angka positif.';
  }
  if (side === 'LONG') {
    if (stopLoss >= entryPrice) {
      return 'Untuk posisi LONG (Buy), Stop Loss harus di bawah harga Entry.';
    }
    if (takeProfit <= entryPrice) {
      return 'Untuk posisi LONG (Buy), Take Profit harus di atas harga Entry.';
    }
  } else {
    if (stopLoss <= entryPrice) {
      return 'Untuk posisi SHORT (Sell), Stop Loss harus di atas harga Entry.';
    }
    if (takeProfit >= entryPrice) {
      return 'Untuk posisi SHORT (Sell), Take Profit harus di bawah harga Entry.';
    }
  }
  return null;
}

