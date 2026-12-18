import { WebSocket, WebSocketServer } from 'ws';
import type { Server as HttpServer } from 'node:http';
import { INSTRUMENTS, getInstrument } from '../src/lib/instruments';
import { getBarBucketTime, timeframeToSeconds } from '../src/lib/chartUtils';
import type { FeedStatus, MarketQuote, OHLCVBar, Timeframe } from '../src/types/terminal';
import { fetchMacroNews, getNewsSnapshot, setOnNewsTranslatedCallback } from './newsAndCalendar';

const quoteCache: Record<string, MarketQuote> = {};
const dailyStatsCache: Record<string, { prevClose: number; high24h: number; low24h: number; volume: number; marketOpen: boolean }> = {};
const futuresBasisCache: Record<string, { basis: number; updatedAt: number }> = {};
type HistoryCacheEntry = {
  bars: OHLCVBar[];
  source: string;
  feedStatus: FeedStatus;
  fetchedAt: number;
  cutoffIndex?: number;
  effectiveTimeframe?: Timeframe;
};
const historyCache: Record<string, HistoryCacheEntry> = {};
const MAX_HISTORY_CACHE_KEYS = 120;

function setBoundedHistoryCache(key: string, entry: HistoryCacheEntry) {
  historyCache[key] = entry;
  const keys = Object.keys(historyCache);
  if (keys.length > MAX_HISTORY_CACHE_KEYS) {
    keys.sort((a, b) => historyCache[a].fetchedAt - historyCache[b].fetchedAt);
    const removeCount = keys.length - MAX_HISTORY_CACHE_KEYS;
    for (let i = 0; i < removeCount; i++) {
      delete historyCache[keys[i]];
    }
  }
}

let wss: WebSocketServer | null = null;
let binanceWs: WebSocket | null = null;
let lastWsHeartbeat = 0;
let wsReconnectAttempt = 0;
let wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
let wsWatchdogTimer: ReturnType<typeof setInterval> | null = null;
let swissquoteInFlight = false;
let cryptoFastInFlight = false;
let yahooLoopInFlight = false;
let lastQuotesUpdateMs = 0;
let serverlessPollInFlight: Promise<void> | null = null;

function estimateSpread(symbol: string, price: number): number {
  if (symbol === 'XAUUSD') return 0.35;
  if (symbol === 'XAGUSD') return 0.025;
  if (symbol.endsWith('JPY')) return 0.015;
  if (price > 0 && price < 0.001) return Number((price * 0.001).toFixed(8));
  if (symbol.includes('USD') && price < 5) return 0.00012;
  if (symbol.startsWith('BTC') || symbol.startsWith('ETH')) return Number((price * 0.0002).toFixed(2));
  return Number(Math.max(0.0001, price * 0.0003).toFixed(4));
}

function broadcastMessage(payloadObj: unknown) {
  if (!wss || wss.clients.size === 0) return;
  const payload = JSON.stringify(payloadObj);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

function broadcastQuote(quote: MarketQuote) {
  broadcastMessage({ type: 'quote', data: quote });
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SuryaBaffetTerminal/1.0)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ==========================================
// 1. LIVE CRYPTO (Binance Vision WS + 1s REST + Coinbase fallback)
// ==========================================
async function fetchCryptoQuotes(): Promise<void> {
  const cryptoInstruments = INSTRUMENTS.filter((i) => i.assetClass === 'CRYPTO' && i.binanceSymbol);
  const symbolsParam = encodeURIComponent(JSON.stringify(cryptoInstruments.map((i) => i.binanceSymbol)));

  try {
    const data = await fetchJsonWithTimeout(
      `https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${symbolsParam}`,
      6000
    );
    if (Array.isArray(data)) {
      const now = new Date().toISOString();
      for (const item of data) {
        const inst = cryptoInstruments.find((i) => i.binanceSymbol === item.symbol);
        if (!inst) continue;
        const price = Number(item.lastPrice);
        if (!Number.isFinite(price) || price <= 0) continue;
        const spread = estimateSpread(inst.symbol, price);
        const quote: MarketQuote = {
          symbol: inst.symbol,
          name: inst.name,
          assetClass: inst.assetClass,
          price,
          bid: Number((price - spread / 2).toFixed(inst.decimals)),
          ask: Number((price + spread / 2).toFixed(inst.decimals)),
          spread,
          change: Number(item.priceChange),
          changePercent: Number(item.priceChangePercent),
          high24h: Number(item.highPrice),
          low24h: Number(item.lowPrice),
          volume: Number(item.volume),
          marketOpen: true,
          source: 'Binance Spot',
          feedStatus: Date.now() - lastWsHeartbeat < 15000 ? 'LIVE_WS' : 'LIVE_POLL',
          lastUpdated: now,
          decimals: inst.decimals,
        };
        quoteCache[inst.symbol] = quote;
        broadcastQuote(quote);
      }
      return;
    }
  } catch {
    // Parallel fallback to Coinbase Exchange public ticker for major USD pairs
    await Promise.allSettled(
      cryptoInstruments.slice(0, 12).map(async (inst) => {
        try {
          const pair = `${inst.symbol.replace('USD', '')}-USD`;
          const [stats, ticker] = await Promise.all([
            fetchJsonWithTimeout(`https://api.exchange.coinbase.com/products/${pair}/stats`, 2800),
            fetchJsonWithTimeout(`https://api.exchange.coinbase.com/products/${pair}/ticker`, 2800),
          ]);
          const price = Number(ticker.price);
          if (!Number.isFinite(price) || price <= 0) return;
          const open = Number(stats.open) || price;
          const bid = Number(ticker.bid) || price;
          const ask = Number(ticker.ask) || price;
          const quote: MarketQuote = {
            symbol: inst.symbol,
            name: inst.name,
            assetClass: inst.assetClass,
            price,
            bid,
            ask,
            spread: Number(Math.max(0, ask - bid).toFixed(inst.decimals)),
            change: Number((price - open).toFixed(inst.decimals)),
            changePercent: open > 0 ? Number((((price - open) / open) * 100).toFixed(2)) : 0,
            high24h: Number(stats.high) || price,
            low24h: Number(stats.low) || price,
            volume: Number(stats.volume) || 0,
            marketOpen: true,
            source: 'Coinbase Exchange',
            feedStatus: 'LIVE_POLL',
            lastUpdated: new Date().toISOString(),
            decimals: inst.decimals,
          };
          quoteCache[inst.symbol] = quote;
          broadcastQuote(quote);
        } catch (err) {
          if (quoteCache[inst.symbol]) {
            quoteCache[inst.symbol].feedStatus = 'CACHED';
            quoteCache[inst.symbol].error = err instanceof Error ? err.message : 'Feed unavailable';
          }
        }
      })
    );
  }
}

async function fetchCryptoQuotesFast(): Promise<void> {
  if (cryptoFastInFlight) return;
  cryptoFastInFlight = true;
  try {
    const cryptoInstruments = INSTRUMENTS.filter((i) => i.assetClass === 'CRYPTO' && i.binanceSymbol);
    const symbolsParam = encodeURIComponent(JSON.stringify(cryptoInstruments.map((i) => i.binanceSymbol)));
    const data = await fetchJsonWithTimeout(
      `https://data-api.binance.vision/api/v3/ticker/bookTicker?symbols=${symbolsParam}`,
      2500
    );
    if (!Array.isArray(data)) return;
    const now = new Date().toISOString();
    for (const item of data) {
      const inst = cryptoInstruments.find((i) => i.binanceSymbol === item.symbol);
      if (!inst) continue;
      const bid = Number(item.bidPrice);
      const ask = Number(item.askPrice);
      if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0) continue;
      const mid = Number(((bid + ask) / 2).toFixed(inst.decimals));
      const existing = quoteCache[inst.symbol];
      const openRef = existing && existing.price > 0 ? existing.price - existing.change : mid;
      const change = Number((mid - openRef).toFixed(inst.decimals));
      const changePercent = openRef > 0 ? Number(((change / openRef) * 100).toFixed(2)) : 0;

      const quote: MarketQuote = {
        symbol: inst.symbol,
        name: inst.name,
        assetClass: inst.assetClass,
        price: mid,
        bid: Number(bid.toFixed(inst.decimals)),
        ask: Number(ask.toFixed(inst.decimals)),
        spread: Number(Math.max(0, ask - bid).toFixed(inst.decimals)),
        change,
        changePercent,
        high24h: existing?.high24h ? Math.max(existing.high24h, mid) : mid,
        low24h: existing?.low24h && existing.low24h > 0 ? Math.min(existing.low24h, mid) : mid,
        volume: existing?.volume || 0,
        marketOpen: true,
        source: 'Binance Spot',
        feedStatus: Date.now() - lastWsHeartbeat < 5000 ? 'LIVE_WS' : 'LIVE_POLL',
        lastUpdated: now,
        decimals: inst.decimals,
      };
      const changed = !existing || existing.price !== mid || existing.bid !== quote.bid || existing.ask !== quote.ask;
      quoteCache[inst.symbol] = quote;
      if (changed) broadcastQuote(quote);
    }
  } catch {
    // Silent fallback
  } finally {
    cryptoFastInFlight = false;
  }
}

// ==========================================
// 2. SWISSQUOTE LIVE SPOT FX & PRECIOUS METALS (1s BBO)
// ==========================================
async function fetchSwissquoteQuotes(): Promise<void> {
  if (swissquoteInFlight) return;
  swissquoteInFlight = true;
  try {
    const spotInstruments = INSTRUMENTS.filter((i) => Boolean(i.swissquoteSymbol));
    await Promise.allSettled(
      spotInstruments.map(async (inst) => {
        try {
          const data = await fetchJsonWithTimeout(
            `https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${inst.swissquoteSymbol}`,
            2500
          );
          const topo = Array.isArray(data) ? data[0] : null;
          const profiles = topo?.spreadProfilePrices;
          if (!Array.isArray(profiles) || profiles.length === 0) return;

          const chosen =
            profiles.find((p: any) => p.spreadProfile === 'prime') ||
            profiles.find((p: any) => p.spreadProfile === 'premium') ||
            profiles[0];

          const bid = Number(chosen.bid);
          const ask = Number(chosen.ask);
          if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0) return;

          const mid = Number(((bid + ask) / 2).toFixed(inst.decimals));
          const spread = Number(Math.max(0, ask - bid).toFixed(inst.decimals));
          const stats = dailyStatsCache[inst.symbol];
          const existing = quoteCache[inst.symbol];

          const prevClose = stats?.prevClose || (existing?.price ? existing.price - existing.change : mid);
          const change = Number((mid - prevClose).toFixed(inst.decimals));
          const changePercent = prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;
          const high24h = Number(
            Math.max(stats?.high24h || 0, existing?.high24h || 0, mid).toFixed(inst.decimals)
          );
          const low24h = Number(
            Math.min(stats?.low24h || Infinity, existing?.low24h || Infinity, mid).toFixed(inst.decimals)
          );

          const priceChanged = !existing || existing.price !== mid || existing.bid !== Number(bid.toFixed(inst.decimals)) || existing.ask !== Number(ask.toFixed(inst.decimals));
          const quote: MarketQuote = {
            symbol: inst.symbol,
            name: inst.name,
            assetClass: inst.assetClass,
            price: mid,
            bid: Number(bid.toFixed(inst.decimals)),
            ask: Number(ask.toFixed(inst.decimals)),
            spread,
            change,
            changePercent,
            high24h: Number.isFinite(high24h) ? high24h : mid,
            low24h: Number.isFinite(low24h) ? low24h : mid,
            volume: stats?.volume || existing?.volume || 0,
            marketOpen: stats?.marketOpen ?? true,
            source: 'Swissquote Spot',
            feedStatus: 'LIVE_WS',
            lastUpdated: new Date().toISOString(),
            decimals: inst.decimals,
          };
          quoteCache[inst.symbol] = quote;
          if (priceChanged) {
            broadcastQuote(quote);
          }
        } catch {
          // Keep existing quote or let Yahoo fallback populate
        }
      })
    );
  } finally {
    swissquoteInFlight = false;
  }
}

// ==========================================
// 3. FOREX, COMMODITIES, INDICES, BONDS, STOCKS (Yahoo Finance + Commercial Adapters)
// ==========================================
async function fetchYahooQuote(symbol: string): Promise<void> {
  const inst = getInstrument(symbol);

  if (process.env.TWELVE_DATA_API_KEY && inst.twelveDataSymbol) {
    try {
      const td = await fetchJsonWithTimeout(
        `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(inst.twelveDataSymbol)}&apikey=${process.env.TWELVE_DATA_API_KEY}`,
        5000
      );
      if (td && td.close && !td.code) {
        const price = Number(td.close);
        const prev = Number(td.previous_close) || price;
        const spread = estimateSpread(inst.symbol, price);
        const quote: MarketQuote = {
          symbol: inst.symbol,
          name: inst.name,
          assetClass: inst.assetClass,
          price,
          bid: Number((price - spread / 2).toFixed(inst.decimals)),
          ask: Number((price + spread / 2).toFixed(inst.decimals)),
          spread,
          change: Number((price - prev).toFixed(inst.decimals)),
          changePercent: Number(td.percent_change) || 0,
          high24h: Number(td.high) || price,
          low24h: Number(td.low) || price,
          volume: Number(td.volume) || 0,
          marketOpen: td.is_market_open ?? true,
          source: 'Twelve Data',
          feedStatus: 'LIVE_POLL',
          lastUpdated: new Date().toISOString(),
          decimals: inst.decimals,
        };
        quoteCache[inst.symbol] = quote;
        broadcastQuote(quote);
        return;
      }
    } catch {
      // Fall through to Yahoo Finance
    }
  }

  try {
    const data = await fetchJsonWithTimeout(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?interval=1m&range=1d`,
      3200
    );
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number') {
      throw new Error('Empty Yahoo Finance meta');
    }
    const yahooPrice = Number(meta.regularMarketPrice);
    const yahooPrev = Number(meta.chartPreviousClose || meta.previousClose || yahooPrice);
    const yahooHigh = Number((meta.regularMarketDayHigh || yahooPrice).toFixed(inst.decimals));
    const yahooLow = Number((meta.regularMarketDayLow || yahooPrice).toFixed(inst.decimals));
    const isMarketOpen = meta.marketState === 'REGULAR' || inst.assetClass === 'FOREX' || inst.assetClass === 'COMMODITIES';

    const existingSpot = quoteCache[inst.symbol];
    if (inst.swissquoteSymbol && existingSpot?.source === 'Swissquote Spot' && existingSpot.price > 0) {
      const basis = existingSpot.price - yahooPrice;
      const adjPrev = Number((yahooPrev + basis).toFixed(inst.decimals));
      dailyStatsCache[inst.symbol] = {
        prevClose: adjPrev,
        high24h: Number((yahooHigh + basis).toFixed(inst.decimals)),
        low24h: Number((yahooLow + basis).toFixed(inst.decimals)),
        volume: Number(meta.regularMarketVolume || 0),
        marketOpen: isMarketOpen,
      };
      return;
    }

    const change = yahooPrice - yahooPrev;
    const changePercent = yahooPrev > 0 ? (change / yahooPrev) * 100 : 0;
    const spread = estimateSpread(inst.symbol, yahooPrice);

    const quote: MarketQuote = {
      symbol: inst.symbol,
      name: inst.name,
      assetClass: inst.assetClass,
      price: Number(yahooPrice.toFixed(inst.decimals)),
      bid: Number((yahooPrice - spread / 2).toFixed(inst.decimals)),
      ask: Number((yahooPrice + spread / 2).toFixed(inst.decimals)),
      spread,
      change: Number(change.toFixed(inst.decimals)),
      changePercent: Number(changePercent.toFixed(2)),
      high24h: yahooHigh,
      low24h: yahooLow,
      volume: Number(meta.regularMarketVolume || 0),
      marketOpen: isMarketOpen,
      source: 'Yahoo Finance',
      feedStatus: 'LIVE_POLL',
      lastUpdated: new Date().toISOString(),
      decimals: inst.decimals,
    };
    quoteCache[inst.symbol] = quote;
    broadcastQuote(quote);
  } catch (err) {
    if (quoteCache[inst.symbol]) {
      quoteCache[inst.symbol] = {
        ...quoteCache[inst.symbol],
        feedStatus: 'CACHED',
        error: err instanceof Error ? err.message : 'Upstream quote error',
      };
    } else {
      quoteCache[inst.symbol] = {
        symbol: inst.symbol,
        name: inst.name,
        assetClass: inst.assetClass,
        price: 0,
        bid: 0,
        ask: 0,
        spread: 0,
        change: 0,
        changePercent: 0,
        high24h: 0,
        low24h: 0,
        volume: 0,
        marketOpen: false,
        source: 'Unavailable',
        feedStatus: 'DISCONNECTED',
        lastUpdated: new Date().toISOString(),
        decimals: inst.decimals,
        error: err instanceof Error ? err.message : 'Feed unavailable',
      };
    }
  }
}

async function refreshTraditionalFast(): Promise<void> {
  if (yahooLoopInFlight) return;
  yahooLoopInFlight = true;
  try {
    const nonCrypto = INSTRUMENTS.filter((i) => i.assetClass !== 'CRYPTO' && !i.swissquoteSymbol);
    await Promise.allSettled(nonCrypto.map((inst) => fetchYahooQuote(inst.symbol)));
  } finally {
    yahooLoopInFlight = false;
  }
}

export async function refreshAllQuotes(): Promise<MarketQuote[]> {
  const nonCrypto = INSTRUMENTS.filter((i) => i.assetClass !== 'CRYPTO');
  const pullAll = Promise.allSettled([
    fetchCryptoQuotes(),
    fetchSwissquoteQuotes(),
    ...nonCrypto.map((inst) => fetchYahooQuote(inst.symbol)),
  ]);
  await Promise.race([
    pullAll,
    new Promise<void>((resolve) => setTimeout(resolve, 6000)),
  ]);
  lastQuotesUpdateMs = Date.now();
  return INSTRUMENTS.map((i) => quoteCache[i.symbol]).filter(Boolean);
}

export async function getQuotesForSymbols(symbols?: string[]): Promise<MarketQuote[]> {
  if (Object.keys(quoteCache).length === 0) {
    await refreshAllQuotes();
  } else if (Date.now() - lastQuotesUpdateMs >= 900) {
    // Keeps 1-second live ticks fresh in serverless environments (e.g. Vercel) without background loops
    if (!serverlessPollInFlight) {
      serverlessPollInFlight = Promise.allSettled([
        fetchSwissquoteQuotes(),
        fetchCryptoQuotesFast(),
        refreshTraditionalFast(),
      ])
        .then(() => {
          lastQuotesUpdateMs = Date.now();
        })
        .finally(() => {
          serverlessPollInFlight = null;
        });
    }
    await serverlessPollInFlight;
  }
  if (!symbols || symbols.length === 0) {
    return INSTRUMENTS.map((i) => quoteCache[i.symbol]).filter(Boolean);
  }
  const missing = symbols.filter((s) => !quoteCache[s] || quoteCache[s].feedStatus === 'DISCONNECTED');
  if (missing.length > 0) {
    await Promise.allSettled(missing.map((s) => fetchYahooQuote(s)));
  }
  return symbols.map((s) => quoteCache[s]).filter(Boolean);
}

export function getCachedQuotesMap(): Record<string, MarketQuote> {
  return { ...quoteCache };
}

// ==========================================
// 3. HISTORICAL OHLCV BARS FOR CHARTING + FREE-DATE BAR REPLAY
// ==========================================
function mapTimeframeToBinance(tf: Timeframe): { interval: string; sec: number } {
  switch (tf) {
    case '1s':
    case '5s':
    case '15s':
    case '30s':
    case '1m':
      return { interval: '1m', sec: 60 };
    case '3m':
      return { interval: '3m', sec: 180 };
    case '5m':
      return { interval: '5m', sec: 300 };
    case '15m':
      return { interval: '15m', sec: 900 };
    case '30m':
    case '45m':
      return { interval: '30m', sec: 1800 };
    case '1h':
      return { interval: '1h', sec: 3600 };
    case '2h':
      return { interval: '2h', sec: 7200 };
    case '4h':
      return { interval: '4h', sec: 14400 };
    case '1D':
      return { interval: '1d', sec: 86400 };
    case '1W':
      return { interval: '1w', sec: 604800 };
    case '1M':
      return { interval: '1M', sec: 2592000 };
  }
}

function mapTimeframeToYahoo(tf: Timeframe): { interval: string; range: string } {
  switch (tf) {
    case '1s':
    case '5s':
    case '15s':
    case '30s':
    case '1m':
      return { interval: '1m', range: '7d' };
    case '3m':
    case '5m':
      return { interval: '5m', range: '60d' };
    case '15m':
      return { interval: '15m', range: '60d' };
    case '30m':
    case '45m':
      return { interval: '30m', range: '60d' };
    case '1h':
    case '2h':
    case '4h':
      return { interval: '1h', range: '730d' };
    case '1D':
      return { interval: '1d', range: 'max' };
    case '1W':
      return { interval: '1wk', range: 'max' };
    case '1M':
      return { interval: '1mo', range: 'max' };
  }
}

function resolveHistoricalYahooTimeframe(tf: Timeframe, targetEndSec: number): Timeframe {
  const ageDays = (Date.now() / 1000 - targetEndSec) / 86400;
  if (['1s', '5s', '15s', '30s', '1m'].includes(tf) && ageDays > 6) {
    return ageDays > 700 ? '1D' : '1h';
  }
  if (['3m', '5m', '15m', '30m', '45m'].includes(tf) && ageDays > 55) {
    return ageDays > 700 ? '1D' : '1h';
  }
  if (['1h', '2h', '4h'].includes(tf) && ageDays > 700) {
    return '1D';
  }
  return tf;
}

function aggregateBars(bars: OHLCVBar[], tf: Timeframe): OHLCVBar[] {
  const bucketSec = timeframeToSeconds(tf);
  if (bucketSec <= 3600 || bars.length === 0) return bars;
  const groups = new Map<number, OHLCVBar[]>();
  for (const b of bars) {
    const key = Math.floor(b.time / bucketSec) * bucketSec;
    const list = groups.get(key);
    if (list) list.push(b);
    else groups.set(key, [b]);
  }
  const out: OHLCVBar[] = [];
  for (const chunk of groups.values()) {
    out.push({
      time: chunk[0].time,
      open: chunk[0].open,
      high: Math.max(...chunk.map((c) => c.high)),
      low: Math.min(...chunk.map((c) => c.low)),
      close: chunk[chunk.length - 1].close,
      volume: chunk.reduce((acc, c) => acc + c.volume, 0),
    });
  }
  return out;
}

async function fetchDeeperYahooHistory(
  symbol: string,
  timeframe: Timeframe,
  beforeSec: number,
  limit: number,
  cacheKey: string,
  fallbackSource: string,
  fallbackFeedStatus: FeedStatus
): Promise<{
  bars: OHLCVBar[];
  source: string;
  feedStatus: FeedStatus;
  lastUpdated: string;
  effectiveTimeframe?: Timeframe;
  hasMoreHistory: boolean;
}> {
  const existingCached = historyCache[cacheKey];
  if (['1D', '1W', '1M'].includes(timeframe) || beforeSec <= 946684800 + 86400 * 7) {
    return {
      bars: [],
      source: fallbackSource,
      feedStatus: fallbackFeedStatus,
      lastUpdated: new Date().toISOString(),
      effectiveTimeframe: existingCached?.effectiveTimeframe || timeframe,
      hasMoreHistory: false,
    };
  }

  const instYahoo = getInstrument(symbol);
  const ageAtCursorDays = (Date.now() / 1000 - (beforeSec - 86400)) / 86400;
  let initialDeepTf: Timeframe = resolveHistoricalYahooTimeframe(timeframe, beforeSec - 86400);
  if (initialDeepTf === timeframe) {
    initialDeepTf = ageAtCursorDays > 680 ? '1D' : ['1h', '2h', '4h'].includes(timeframe) ? '1D' : '1h';
  }

  const candidateTfs: Timeframe[] = initialDeepTf === '1h' ? ['1h', '1D'] : [initialDeepTf];
  const minYahooIntraday1h = Math.floor(Date.now() / 1000 - 725 * 86400);
  const period2 = Math.floor(beforeSec - 1);

  for (const deeperTf of candidateTfs) {
    try {
      const { interval: deepInterval } = mapTimeframeToYahoo(deeperTf);
      const period1 =
        deeperTf === '1h'
          ? Math.max(minYahooIntraday1h, period2 - 365 * 86400)
          : Math.max(946684800, period2 - 15 * 365 * 86400);
      if (period2 <= period1 + 86400) continue;

      const deeperUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(instYahoo.yahooSymbol)}?interval=${deepInterval}&period1=${period1}&period2=${period2}`;
      const deepData = await fetchJsonWithTimeout(deeperUrl, 9000);
      const deepResult = deepData?.chart?.result?.[0];
      const deepTs: number[] = deepResult?.timestamp || [];
      const deepQuote = deepResult?.indicators?.quote?.[0];
      if (!deepQuote || deepTs.length === 0) continue;

      const stableBasis = instYahoo.swissquoteSymbol ? futuresBasisCache[symbol]?.basis || 0 : 0;
      const deepBars: OHLCVBar[] = [];
      for (let i = 0; i < deepTs.length; i++) {
        const t = deepTs[i];
        if (t >= beforeSec) continue;
        const o = deepQuote.open?.[i];
        const h = deepQuote.high?.[i];
        const l = deepQuote.low?.[i];
        const c = deepQuote.close?.[i];
        const v = deepQuote.volume?.[i] ?? 0;
        if (o == null || h == null || l == null || c == null) continue;
        deepBars.push({
          time: t,
          open: Number((Number(o) + stableBasis).toFixed(instYahoo.decimals)),
          high: Number((Number(h) + stableBasis).toFixed(instYahoo.decimals)),
          low: Number((Number(l) + stableBasis).toFixed(instYahoo.decimals)),
          close: Number((Number(c) + stableBasis).toFixed(instYahoo.decimals)),
          volume: Number(v),
        });
      }

      if (deepBars.length > 0) {
        const mergedMap = new Map<number, OHLCVBar>();
        for (const b of [...deepBars, ...(existingCached?.bars || [])]) mergedMap.set(b.time, b);
        const combined = Array.from(mergedMap.values()).sort((a, b) => a.time - b.time);
        setBoundedHistoryCache(cacheKey, {
          bars: combined,
          source: existingCached?.source || fallbackSource,
          feedStatus: existingCached?.feedStatus || fallbackFeedStatus,
          fetchedAt: existingCached?.fetchedAt || Date.now(),
          cutoffIndex: existingCached?.cutoffIndex,
          effectiveTimeframe: existingCached?.effectiveTimeframe || timeframe,
        });
        const slicedDeep = deepBars.slice(-limit);
        return {
          bars: slicedDeep,
          source: `${fallbackSource} (${deeperTf})`,
          feedStatus: fallbackFeedStatus,
          lastUpdated: new Date().toISOString(),
          effectiveTimeframe: existingCached?.effectiveTimeframe || timeframe,
          hasMoreHistory: period1 > 946684800 + 86400 * 30,
        };
      }
    } catch {
      // Try next deeper resolution or return empty gracefully
    }
  }

  return {
    bars: [],
    source: fallbackSource,
    feedStatus: fallbackFeedStatus,
    lastUpdated: new Date().toISOString(),
    effectiveTimeframe: existingCached?.effectiveTimeframe || timeframe,
    hasMoreHistory: false,
  };
}

export async function fetchChartHistory(
  symbol: string,
  timeframe: Timeframe,
  limit = 2500,
  endTimeSec?: number,
  beforeSec?: number
): Promise<{
  bars: OHLCVBar[];
  source: string;
  feedStatus: FeedStatus;
  lastUpdated: string;
  cutoffIndex?: number;
  effectiveTimeframe?: Timeframe;
  hasMoreHistory?: boolean;
  error?: string;
}> {
  const hasReplayTarget = typeof endTimeSec === 'number' && Number.isFinite(endTimeSec) && endTimeSec > 0;
  const hasBeforeCursor =
    !hasReplayTarget && typeof beforeSec === 'number' && Number.isFinite(beforeSec) && beforeSec > 0;
  const cacheKey = hasReplayTarget
    ? `${symbol}_${timeframe}_replay_${Math.floor(endTimeSec / 60)}`
    : `${symbol}_${timeframe}`;

  const cached = historyCache[cacheKey];
  const cacheMaxAge = hasReplayTarget ? 300000 : 12000;

  if (hasBeforeCursor && cached && cached.bars.length > 0) {
    const olderInCache = cached.bars.filter((b) => b.time < beforeSec);
    if (olderInCache.length > 0) {
      const slicedOlder = olderInCache.slice(-limit);
      return {
        bars: slicedOlder,
        source: cached.source,
        feedStatus: cached.feedStatus,
        lastUpdated: new Date(cached.fetchedAt).toISOString(),
        effectiveTimeframe: cached.effectiveTimeframe,
        hasMoreHistory:
          olderInCache.length > slicedOlder.length ||
          Boolean(getInstrument(symbol).binanceSymbol) ||
          (!['1D', '1W', '1M'].includes(timeframe) && (olderInCache[0]?.time || beforeSec) > 946684800 + 86400 * 30),
      };
    }
    if (!getInstrument(symbol).binanceSymbol) {
      return fetchDeeperYahooHistory(
        symbol,
        timeframe,
        beforeSec,
        limit,
        cacheKey,
        cached.source,
        cached.feedStatus
      );
    }
  }

  if (!hasBeforeCursor && cached && Date.now() - cached.fetchedAt < cacheMaxAge) {
    const sliced = hasReplayTarget ? cached.bars : cached.bars.slice(-limit);
    return {
      bars: sliced,
      source: cached.source,
      feedStatus: cached.feedStatus,
      lastUpdated: new Date(cached.fetchedAt).toISOString(),
      cutoffIndex: cached.cutoffIndex,
      effectiveTimeframe: cached.effectiveTimeframe,
      hasMoreHistory: hasReplayTarget
        ? false
        : cached.bars.length > sliced.length ||
          (Boolean(getInstrument(symbol).binanceSymbol) && sliced.length >= 1000) ||
          (!getInstrument(symbol).binanceSymbol &&
            !['1D', '1W', '1M'].includes(timeframe) &&
            (sliced[0]?.time || Date.now() / 1000) > 946684800 + 86400 * 30),
    };
  }

  const inst = getInstrument(symbol);

  // 1. Binance Vision Klines for Crypto (supports deep multi-page historical loading back to 2017!)
  if (inst.binanceSymbol) {
    try {
      const { interval } = mapTimeframeToBinance(timeframe);
      const mapKline = (k: any[]): OHLCVBar => ({
        time: Math.floor(Number(k[0]) / 1000),
        open: Number(k[1]),
        high: Number(k[2]),
        low: Number(k[3]),
        close: Number(k[4]),
        volume: Number(k[5]),
      });

      if (hasReplayTarget) {
        const half = Math.min(360, Math.max(120, Math.floor(limit / 2)));
        const targetMs = Math.floor(endTimeSec * 1000);
        const [pastRaw, futureRaw] = await Promise.all([
          fetchJsonWithTimeout(
            `https://data-api.binance.vision/api/v3/klines?symbol=${inst.binanceSymbol}&interval=${interval}&endTime=${targetMs}&limit=${half}`,
            8000
          ).catch(() => []),
          fetchJsonWithTimeout(
            `https://data-api.binance.vision/api/v3/klines?symbol=${inst.binanceSymbol}&interval=${interval}&startTime=${targetMs + 1}&limit=${half}`,
            8000
          ).catch(() => []),
        ]);

        let pastBars = Array.isArray(pastRaw) ? pastRaw.map(mapKline) : [];
        let futureBars = Array.isArray(futureRaw) ? futureRaw.map(mapKline) : [];

        // If coin didn't exist at requested date (e.g. SUI/PEPE in 2019), fetch earliest available bars
        if (pastBars.length === 0 && futureBars.length > 0) {
          pastBars = futureBars.slice(0, Math.min(60, Math.floor(futureBars.length / 2)));
          futureBars = futureBars.slice(pastBars.length);
        }

        const mergedMap = new Map<number, OHLCVBar>();
        for (const b of [...pastBars, ...futureBars]) mergedMap.set(b.time, b);
        const bars = Array.from(mergedMap.values()).sort((a, b) => a.time - b.time);

        if (bars.length > 0) {
          const cutoffIndex = Math.max(15, Math.min(bars.length, pastBars.length || Math.floor(bars.length / 2)));
          setBoundedHistoryCache(cacheKey, {
            bars,
            source: 'Binance Historical Replay',
            feedStatus: 'LIVE_POLL',
            fetchedAt: Date.now(),
            cutoffIndex,
            effectiveTimeframe: timeframe,
          });
          return {
            bars,
            source: 'Binance Historical Replay',
            feedStatus: 'LIVE_POLL',
            lastUpdated: new Date().toISOString(),
            cutoffIndex,
            effectiveTimeframe: timeframe,
            hasMoreHistory: false,
          };
        }
      } else {
        const targetBars = Math.max(200, Math.min(limit, 5000));
        const maxPages = Math.min(5, Math.ceil(targetBars / 1000));
        const collectedMap = new Map<number, OHLCVBar>();
        let cursorEndMs: number | undefined = hasBeforeCursor
          ? Math.floor(beforeSec * 1000) - 1
          : undefined;
        let lastPageWasFull = false;

        for (let page = 0; page < maxPages; page++) {
          const remaining = targetBars - collectedMap.size;
          if (remaining <= 0) break;
          const batchSize = Math.min(1000, remaining);
          const endParam = cursorEndMs !== undefined ? `&endTime=${cursorEndMs}` : '';
          const raw = await fetchJsonWithTimeout(
            `https://data-api.binance.vision/api/v3/klines?symbol=${inst.binanceSymbol}&interval=${interval}&limit=${batchSize}${endParam}`,
            8000
          );
          if (!Array.isArray(raw) || raw.length === 0) {
            lastPageWasFull = false;
            break;
          }
          const pageBars = raw.map(mapKline).filter((b) => !hasBeforeCursor || b.time < beforeSec);
          for (const b of pageBars) collectedMap.set(b.time, b);
          lastPageWasFull = raw.length >= batchSize;
          const earliestMs = Number(raw[0]?.[0]);
          if (!Number.isFinite(earliestMs) || !lastPageWasFull) break;
          cursorEndMs = earliestMs - 1;
        }

        const bars = Array.from(collectedMap.values()).sort((a, b) => a.time - b.time);
        const feedStatus: FeedStatus = Date.now() - lastWsHeartbeat < 15000 ? 'LIVE_WS' : 'LIVE_POLL';
        if (bars.length > 0) {
          if (hasBeforeCursor && cached) {
            const combinedMap = new Map<number, OHLCVBar>();
            for (const b of [...bars, ...cached.bars]) combinedMap.set(b.time, b);
            const combined = Array.from(combinedMap.values()).sort((a, b) => a.time - b.time);
            setBoundedHistoryCache(cacheKey, {
              bars: combined,
              source: 'Binance Spot',
              feedStatus,
              fetchedAt: cached.fetchedAt,
            });
          } else if (!hasBeforeCursor) {
            setBoundedHistoryCache(cacheKey, { bars, source: 'Binance Spot', feedStatus, fetchedAt: Date.now() });
          }
          return {
            bars,
            source: 'Binance Spot',
            feedStatus,
            lastUpdated: new Date().toISOString(),
            hasMoreHistory: lastPageWasFull,
          };
        }
        if (hasBeforeCursor) {
          return {
            bars: [],
            source: 'Binance Spot',
            feedStatus,
            lastUpdated: new Date().toISOString(),
            hasMoreHistory: false,
          };
        }
      }
    } catch {
      // Fall through to Yahoo Finance
    }
  }

  // 2. Yahoo Finance Chart API (Live + Deep Historical Any-Year Replay)
  try {
    const effectiveTf = hasReplayTarget
      ? resolveHistoricalYahooTimeframe(timeframe, endTimeSec)
      : timeframe;
    const { interval, range } = mapTimeframeToYahoo(effectiveTf);

    let yahooUrl: string;
    if (hasReplayTarget) {
      const tfSec = timeframeToSeconds(effectiveTf);
      const nowSec = Math.floor(Date.now() / 1000);
      const period1 = Math.max(946684800, Math.floor(endTimeSec - tfSec * 240));
      const period2 = Math.min(nowSec, Math.floor(endTimeSec + tfSec * 240));
      yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?interval=${interval}&period1=${period1}&period2=${Math.max(period1 + tfSec * 10, period2)}`;
    } else {
      yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?interval=${interval}&range=${range}`;
    }

    const data = await fetchJsonWithTimeout(yahooUrl, 9000);
    const result = data?.chart?.result?.[0];
    const timestamps: number[] = result?.timestamp || [];
    const quote = result?.indicators?.quote?.[0];
    if (!quote || timestamps.length === 0) {
      throw new Error('No historical candle bars returned for the selected date range');
    }

    let bars: OHLCVBar[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;
      if (o == null || h == null || l == null || c == null) continue;
      bars.push({
        time: timestamps[i],
        open: Number(o),
        high: Number(h),
        low: Number(l),
        close: Number(c),
        volume: Number(v),
      });
    }

    if (effectiveTf === '2h' || effectiveTf === '4h') {
      bars = aggregateBars(bars, effectiveTf);
    }

    // Align trailing partial Yahoo bar (e.g. 15:09:50 on 30m) onto its canonical timeframe open bucket
    const tfSecForNorm = timeframeToSeconds(effectiveTf);
    if (tfSecForNorm <= 14400 && bars.length > 0) {
      const normalized: OHLCVBar[] = [];
      for (const b of bars) {
        const bucketTime =
          effectiveTf === '2h' || effectiveTf === '4h'
            ? b.time
            : getBarBucketTime(b.time, effectiveTf);
        const prev = normalized[normalized.length - 1];
        if (prev && prev.time === bucketTime) {
          prev.high = Math.max(prev.high, b.high);
          prev.low = Math.min(prev.low, b.low);
          prev.close = b.close;
          prev.volume += b.volume;
        } else if (!prev || bucketTime > prev.time) {
          normalized.push({ ...b, time: bucketTime });
        }
      }
      bars = normalized;
    }

    const deduped: OHLCVBar[] = [];
    let lastT = 0;
    for (const b of bars) {
      if (b.time > lastT) {
        deduped.push(b);
        lastT = b.time;
      }
    }

    let fullAligned = deduped;
    let sourceLabel = hasReplayTarget ? 'Yahoo Historical Replay' : 'Yahoo Finance';
    let feedStatus: FeedStatus = 'LIVE_POLL';

    // Only align onto live Swissquote spot for TODAY'S live chart — NEVER corrupt past historical years!
    const isRecentLive = !hasReplayTarget || Date.now() / 1000 - endTimeSec < 86400 * 2;
    if (inst.swissquoteSymbol && isRecentLive && fullAligned.length > 0) {
      if (!quoteCache[symbol] || quoteCache[symbol].source !== 'Swissquote Spot' || Date.now() - Date.parse(quoteCache[symbol].lastUpdated || '') > 3000) {
        await fetchSwissquoteQuotes();
      }
      const spot = quoteCache[symbol];
      if (spot?.source === 'Swissquote Spot' && spot.price > 0) {
        const metaFutures = Number(result?.meta?.regularMarketPrice);
        const refFutures = Number.isFinite(metaFutures) && metaFutures > 0 ? metaFutures : fullAligned[fullAligned.length - 1].close;
        const measuredBasis = spot.price - refFutures;
        const cachedBasis = futuresBasisCache[symbol];
        if (
          !cachedBasis ||
          Date.now() - cachedBasis.updatedAt > 1800000 ||
          Math.abs(measuredBasis - cachedBasis.basis) > Math.max(spot.price * 0.005, 5)
        ) {
          futuresBasisCache[symbol] = { basis: measuredBasis, updatedAt: Date.now() };
        }
        const stableBasis = futuresBasisCache[symbol].basis;
        fullAligned = fullAligned.map((b, idx) => {
          const isLast = idx === fullAligned.length - 1 && !hasReplayTarget;
          const o = b.open + stableBasis;
          const c = isLast ? spot.price : b.close + stableBasis;
          const h = Math.max(b.high + stableBasis, o, c);
          const l = Math.min(b.low + stableBasis, o, c);
          return {
            ...b,
            open: Number(o.toFixed(inst.decimals)),
            high: Number(h.toFixed(inst.decimals)),
            low: Number(l.toFixed(inst.decimals)),
            close: Number(c.toFixed(inst.decimals)),
          };
        });
        sourceLabel = 'Swissquote Spot';
        feedStatus = 'LIVE_WS';
      }
    }

    let cutoffIndex: number | undefined;
    if (hasReplayTarget && fullAligned.length > 0) {
      const idx = fullAligned.findIndex((b) => b.time >= endTimeSec);
      cutoffIndex = idx === -1 ? fullAligned.length : Math.max(15, idx + 1);
    }

    // Cache full fetched Yahoo history so `before` pagination slices instantly from memory!
    setBoundedHistoryCache(cacheKey, {
      bars: fullAligned,
      source: sourceLabel,
      feedStatus,
      fetchedAt: Date.now(),
      cutoffIndex,
      effectiveTimeframe: effectiveTf,
    });

    if (hasBeforeCursor) {
      const older = fullAligned.filter((b) => b.time < beforeSec);
      if (older.length === 0) {
        return fetchDeeperYahooHistory(
          symbol,
          timeframe,
          beforeSec,
          limit,
          cacheKey,
          sourceLabel,
          feedStatus
        );
      }
      const slicedOlder = older.slice(-limit);
      return {
        bars: slicedOlder,
        source: sourceLabel,
        feedStatus,
        lastUpdated: new Date().toISOString(),
        effectiveTimeframe: effectiveTf,
        hasMoreHistory:
          older.length > slicedOlder.length ||
          (!['1D', '1W', '1M'].includes(timeframe) &&
            (slicedOlder[0]?.time || beforeSec) > 946684800 + 86400 * 30),
      };
    }

    const sliced = hasReplayTarget ? fullAligned : fullAligned.slice(-limit);
    return {
      bars: sliced,
      source: sourceLabel,
      feedStatus,
      lastUpdated: new Date().toISOString(),
      cutoffIndex,
      effectiveTimeframe: effectiveTf,
      hasMoreHistory: hasReplayTarget
        ? false
        : fullAligned.length > sliced.length ||
          (!['1D', '1W', '1M'].includes(timeframe) &&
            (sliced[0]?.time || Date.now() / 1000) > 946684800 + 86400 * 30),
    };
  } catch (err) {
    if (cached) {
      const sliced = hasBeforeCursor
        ? cached.bars.filter((b) => b.time < beforeSec).slice(-limit)
        : hasReplayTarget
        ? cached.bars
        : cached.bars.slice(-limit);
      return {
        bars: sliced,
        source: cached.source,
        feedStatus: 'CACHED',
        lastUpdated: new Date(cached.fetchedAt).toISOString(),
        cutoffIndex: cached.cutoffIndex,
        effectiveTimeframe: cached.effectiveTimeframe,
        hasMoreHistory: !hasReplayTarget && cached.bars.length > sliced.length,
        error: err instanceof Error ? err.message : 'Upstream history fetch failed',
      };
    }
    return {
      bars: [],
      source: 'Unavailable',
      feedStatus: 'DISCONNECTED',
      lastUpdated: new Date().toISOString(),
      hasMoreHistory: false,
      error: err instanceof Error ? err.message : 'Failed to fetch market history',
    };
  }
}

// ==========================================
// 4. REAL-TIME 1-SECOND WEBSOCKET ENGINE
// ==========================================
function scheduleUpstreamCryptoReconnect() {
  if (wsReconnectTimer) return;
  wsReconnectAttempt += 1;
  const baseMs = Math.min(60_000, 2000 * 2 ** Math.min(wsReconnectAttempt - 1, 5));
  const jitterMs = Math.round(Math.random() * 1200);
  wsReconnectTimer = setTimeout(() => {
    wsReconnectTimer = null;
    connectUpstreamCryptoStream();
  }, baseMs + jitterMs);
}

function connectUpstreamCryptoStream() {
  const streams = INSTRUMENTS.filter((i) => i.binanceSymbol)
    .flatMap((i) => [
      `${i.binanceSymbol!.toLowerCase()}@miniTicker`,
      `${i.binanceSymbol!.toLowerCase()}@bookTicker`,
    ])
    .join('/');
  const url = `wss://data-stream.binance.vision/stream?streams=${streams}`;

  try {
    if (binanceWs && (binanceWs.readyState === WebSocket.OPEN || binanceWs.readyState === WebSocket.CONNECTING)) {
      binanceWs.terminate();
    }
    binanceWs = new WebSocket(url);
    binanceWs.on('open', () => {
      lastWsHeartbeat = Date.now();
      wsReconnectAttempt = 0;
      console.log('[MarketWS] Connected to Binance Vision live sub-second crypto stream');
    });
    binanceWs.on('message', (raw) => {
      try {
        lastWsHeartbeat = Date.now();
        const msg = JSON.parse(raw.toString());
        const streamName: string = msg?.stream || '';
        const d = msg?.data;
        if (!d || !d.s) return;
        const inst = INSTRUMENTS.find((i) => i.binanceSymbol === d.s);
        if (!inst) return;

        if (streamName.endsWith('@bookTicker') || (d.b && d.a && !d.c)) {
          const bid = Number(d.b);
          const ask = Number(d.a);
          if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0) return;
          const mid = Number(((bid + ask) / 2).toFixed(inst.decimals));
          const existing = quoteCache[inst.symbol];
          const openRef = existing && existing.price > 0 ? existing.price - existing.change : mid;
          const change = Number((mid - openRef).toFixed(inst.decimals));
          const changePercent = openRef > 0 ? Number(((change / openRef) * 100).toFixed(2)) : 0;
          const quote: MarketQuote = {
            symbol: inst.symbol,
            name: inst.name,
            assetClass: inst.assetClass,
            price: mid,
            bid: Number(bid.toFixed(inst.decimals)),
            ask: Number(ask.toFixed(inst.decimals)),
            spread: Number(Math.max(0, ask - bid).toFixed(inst.decimals)),
            change,
            changePercent,
            high24h: existing?.high24h ? Math.max(existing.high24h, mid) : mid,
            low24h: existing?.low24h && existing.low24h > 0 ? Math.min(existing.low24h, mid) : mid,
            volume: existing?.volume || 0,
            marketOpen: true,
            source: 'Binance Spot WS',
            feedStatus: 'LIVE_WS',
            lastUpdated: new Date().toISOString(),
            decimals: inst.decimals,
          };
          quoteCache[inst.symbol] = quote;
          broadcastQuote(quote);
          return;
        }

        const price = Number(d.c);
        if (!Number.isFinite(price) || price <= 0) return;
        const open = Number(d.o) || price;
        const spread = estimateSpread(inst.symbol, price);
        const quote: MarketQuote = {
          symbol: inst.symbol,
          name: inst.name,
          assetClass: inst.assetClass,
          price,
          bid: Number((price - spread / 2).toFixed(inst.decimals)),
          ask: Number((price + spread / 2).toFixed(inst.decimals)),
          spread,
          change: Number((price - open).toFixed(inst.decimals)),
          changePercent: open > 0 ? Number((((price - open) / open) * 100).toFixed(2)) : 0,
          high24h: Number(d.h) || price,
          low24h: Number(d.l) || price,
          volume: Number(d.v) || 0,
          marketOpen: true,
          source: 'Binance Spot WS',
          feedStatus: 'LIVE_WS',
          lastUpdated: new Date().toISOString(),
          decimals: inst.decimals,
        };
        quoteCache[inst.symbol] = quote;
        broadcastQuote(quote);
      } catch {
        // Ignore malformed tick
      }
    });
    binanceWs.on('error', () => {
      // Quietly fallback to polling
    });
    binanceWs.on('close', () => {
      scheduleUpstreamCryptoReconnect();
    });
  } catch {
    scheduleUpstreamCryptoReconnect();
  }
}

export function initMarketWebSocketServer(httpServer: HttpServer) {
  wss = new WebSocketServer({ server: httpServer, path: '/ws/market' });

  wss.on('connection', (socket) => {
    const snapshot = Object.values(quoteCache);
    if (snapshot.length > 0) {
      socket.send(JSON.stringify({ type: 'snapshot', data: snapshot }));
    }
    const newsSnap = getNewsSnapshot();
    if (newsSnap.items.length > 0) {
      socket.send(JSON.stringify({ type: 'news', data: newsSnap }));
    }
  });

  // Initial pull for quotes & auto-translated Indonesian news wire
  setOnNewsTranslatedCallback((snap) => {
    broadcastMessage({ type: 'news', data: snap });
  });
  refreshAllQuotes().catch((e) => console.error('[MarketData] Initial pull error:', e));
  fetchMacroNews(true)
    .then((snap) => broadcastMessage({ type: 'news', data: snap }))
    .catch((e) => console.error('[MacroNews] Initial pull error:', e));

  // Real-time 1-second loop: Swissquote Spot + Crypto fast REST + Traditional Yahoo 1s + WS Market & News Sync!
  setInterval(() => {
    lastQuotesUpdateMs = Date.now();
    fetchSwissquoteQuotes().catch(() => {});
    fetchCryptoQuotesFast().catch(() => {});
    refreshTraditionalFast().catch(() => {});
    const snap = Object.values(quoteCache);
    const newsSnap = getNewsSnapshot();
    broadcastMessage({
      type: 'pulse_1s',
      serverTime: new Date().toISOString(),
      quotes: snap,
      news: newsSnap,
    });
  }, 1000);

  // Real-time 1-second breaking news wire pull + background Bahasa Indonesia translation
  setInterval(() => {
    fetchMacroNews(true)
      .then((snap) => broadcastMessage({ type: 'news', data: snap }))
      .catch(() => {});
  }, 1000);

  // Full 15s crypto 24h stats reconciliation
  setInterval(() => {
    fetchCryptoQuotes().catch(() => {});
  }, 15000);

  // 25s stale stream watchdog: terminate frozen upstream WS so close triggers backoff reconnect
  if (wsWatchdogTimer) clearInterval(wsWatchdogTimer);
  wsWatchdogTimer = setInterval(() => {
    if (
      binanceWs &&
      binanceWs.readyState === WebSocket.OPEN &&
      lastWsHeartbeat > 0 &&
      Date.now() - lastWsHeartbeat > 25_000
    ) {
      binanceWs.terminate();
    }
  }, 10_000);

  connectUpstreamCryptoStream();
}
