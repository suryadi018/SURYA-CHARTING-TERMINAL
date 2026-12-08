import Parser from 'rss-parser';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { EconomicEvent, MacroCategory, MacroNewsItem, UrgencyLevel } from '../src/types/terminal';
import {
  isLikelyIndonesianText,
  isNativeIndonesianFeed,
  mergeAndSortRealtimeNews,
} from '../src/lib/newsTranslation';
import { translateNewsBatch } from './ai';

interface FeedDef {
  name: string;
  url: string;
  defaultCategory: MacroCategory;
}

const fastParser = new Parser({
  timeout: 2600,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; SuryaBaffetTerminal/1.0)',
  },
});

const secondaryParser = new Parser({
  timeout: 4500,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; SuryaBaffetTerminal/1.0)',
  },
});

// High-frequency real-time wires polled on 1-second cadence (all verified HTTP 200 without 429)
const FAST_REALTIME_FEEDS: FeedDef[] = [
  {
    name: 'MarketWatch Real-Time',
    url: 'https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'Investing.com ID News',
    url: 'https://id.investing.com/rss/news.rss',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'Investing.com ID Forex',
    url: 'https://id.investing.com/rss/news_1.rss',
    defaultCategory: 'US Dollar',
  },
  {
    name: 'Investing.com ID Komoditas',
    url: 'https://id.investing.com/rss/news_14.rss',
    defaultCategory: 'Commodities',
  },
  {
    name: 'Investing.com ID Kripto',
    url: 'https://id.investing.com/rss/news_301.rss',
    defaultCategory: 'Cryptocurrency',
  },
  {
    name: 'CoinTelegraph',
    url: 'https://cointelegraph.com/rss',
    defaultCategory: 'Cryptocurrency',
  },
  {
    name: 'CNBC Indonesia Market',
    url: 'https://www.cnbcindonesia.com/market/rss',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'CNBC Indonesia News',
    url: 'https://www.cnbcindonesia.com/news/rss',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'CNN Indonesia Ekonomi',
    url: 'https://www.cnnindonesia.com/ekonomi/rss',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'Detik Finance',
    url: 'https://finance.detik.com/rss',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'Antara Ekonomi',
    url: 'https://www.antaranews.com/rss/ekonomi.xml',
    defaultCategory: 'Global Economy',
  },
];

// Macro & central bank breaking feeds polled every 12 seconds without blocking the 1s stream
const SECONDARY_FEEDS: FeedDef[] = [
  {
    name: 'Investing.com News',
    url: 'https://www.investing.com/rss/news.rss',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'Investing.com Forex',
    url: 'https://www.investing.com/rss/news_1.rss',
    defaultCategory: 'US Dollar',
  },
  {
    name: 'Investing.com Commodities',
    url: 'https://www.investing.com/rss/news_14.rss',
    defaultCategory: 'Commodities',
  },
  {
    name: 'Investing.com Crypto',
    url: 'https://www.investing.com/rss/news_301.rss',
    defaultCategory: 'Cryptocurrency',
  },
  {
    name: 'CNBC Markets',
    url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'CNBC World Economy',
    url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'BBC Business',
    url: 'https://feeds.bbci.co.uk/news/business/rss.xml',
    defaultCategory: 'Global Economy',
  },
  {
    name: 'Federal Reserve',
    url: 'https://www.federalreserve.gov/feeds/press_all.xml',
    defaultCategory: 'Federal Reserve',
  },
  {
    name: 'European Central Bank',
    url: 'https://www.ecb.europa.eu/rss/press.html',
    defaultCategory: 'Monetary Policy',
  },
];

const TRANSLATION_DISK_CACHE_PATH = path.join('/tmp', 'sbt-news-translations-id.json');

interface CachedTranslation {
  indonesianTitle: string;
  indonesianSummary: string;
  updatedAt: number;
}

const translationCache = new Map<string, CachedTranslation>();
const rawPoolById = new Map<string, MacroNewsItem>();
const feedStatusBySource = new Map<string, { source: string; ok: boolean; error?: string }>();
const retryCooldownById = new Map<string, number>();

let newsCache: MacroNewsItem[] = [];
let newsLastUpdated = '';
let lastNewsFetchMs = 0;
let lastSecondaryFetchMs = 0;
let newsFetchInFlight: Promise<{
  items: MacroNewsItem[];
  lastUpdated: string;
  feedStatus: { source: string; ok: boolean; error?: string }[];
}> | null = null;

let translationWorkerRunning = false;
let translationWorkerNextAllowedMs = 0;
let diskSaveTimer: ReturnType<typeof setTimeout> | null = null;
let onNewsTranslatedCallback:
  | ((snapshot: {
      items: MacroNewsItem[];
      lastUpdated: string;
      feedStatus: { source: string; ok: boolean; error?: string }[];
    }) => void)
  | null = null;

let calendarCache: EconomicEvent[] = [];
let calendarLastUpdated = '';
let calendarSourceStatus = { source: 'Forex Factory / FairEconomy Feed', ok: true, error: '' };
let lastCalendarFetchMs = 0;

function hasCorruptJsonBleed(s: string): boolean {
  return /"\s*:/.test(s) || /uriany/i.test(s) || /urianSummary/i.test(s);
}

function loadTranslationDiskCache() {
  try {
    if (!fs.existsSync(TRANSLATION_DISK_CACHE_PATH)) return;
    const raw = fs.readFileSync(TRANSLATION_DISK_CACHE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      for (const [id, entry] of Object.entries<any>(parsed)) {
        if (
          entry?.indonesianTitle &&
          typeof entry.indonesianTitle === 'string' &&
          !hasCorruptJsonBleed(entry.indonesianTitle) &&
          !hasCorruptJsonBleed(entry.indonesianSummary || '')
        ) {
          translationCache.set(id, {
            indonesianTitle: entry.indonesianTitle,
            indonesianSummary: entry.indonesianSummary || entry.indonesianTitle,
            updatedAt: Number(entry.updatedAt || Date.now()),
          });
        }
      }
    }
  } catch {
    // Ignore corrupt cache file
  }
}

function scheduleSaveTranslationDiskCache() {
  if (diskSaveTimer) return;
  diskSaveTimer = setTimeout(() => {
    diskSaveTimer = null;
    try {
      const sorted = Array.from(translationCache.entries())
        .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
        .slice(0, 600);
      const obj: Record<string, CachedTranslation> = {};
      for (const [k, v] of sorted) obj[k] = v;
      fs.writeFileSync(TRANSLATION_DISK_CACHE_PATH, JSON.stringify(obj), 'utf8');
    } catch {
      // Ignore write failures
    }
  }, 600);
}

loadTranslationDiskCache();

export function setOnNewsTranslatedCallback(
  cb: (snapshot: {
    items: MacroNewsItem[];
    lastUpdated: string;
    feedStatus: { source: string; ok: boolean; error?: string }[];
  }) => void
) {
  onNewsTranslatedCallback = cb;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyCategory(title: string, summary: string, fallback: MacroCategory): MacroCategory {
  const text = `${title} ${summary}`.toLowerCase();
  if (/gold|xau|bullion|precious metal|emas|antam|logam mulia/.test(text)) return 'Gold Market';
  if (/bitcoin|btc|crypto|ethereum|solana|xrp|etf.*crypto|kripto|aset digital/.test(text)) return 'Cryptocurrency';
  if (/federal reserve|\bfed\b|powell|fomc|the fed/.test(text)) return 'Federal Reserve';
  if (/inflation|cpi|pce|ppi|consumer price|inflasi|harga konsumen/.test(text)) return 'Inflation';
  if (/payroll|nfp|unemployment|jobless|labor|employment|tenaga kerja|pengangguran/.test(text)) return 'Employment';
  if (/interest rate|rate cut|rate hike|bps|basis point|suku bunga|bi rate/.test(text)) return 'Interest Rates';
  if (/monetary policy|central bank|ecb|boj|boe|lagarde|ueda|bank indonesia|kebijakan moneter|bank sentral/.test(text))
    return 'Monetary Policy';
  if (/recession|contraction|hard landing|slowdown|resesi|perlambatan/.test(text)) return 'Recession';
  if (/war|tariff|sanction|geopolit|middle east|ukraine|taiwan|conflict|perang|tarif|geopolitik/.test(text))
    return 'Geopolitics';
  if (/oil|crude|opec|silver|copper|commodit|minyak|perak|komoditas|nikel|batu bara/.test(text)) return 'Commodities';
  if (/dollar|dxy|greenback|usd|treasury|rupiah|dolar/.test(text)) return 'US Dollar';
  return fallback;
}

function classifyUrgency(title: string, summary: string): UrgencyLevel {
  const text = `${title} ${summary}`.toLowerCase();
  if (/emergency|surprise|fomc|rate decision|cpi|nfp|war|attack|crisis|crash|surge|breaking|darurat|krisis|anjlok|melonjak|perang/.test(text)) {
    return 'CRITICAL';
  }
  if (/fed|powell|inflation|treasury|yield|gold|bitcoin|recession|tariff|ecb|boj|inflasi|suku bunga|emas|rupiah|dolar|bank indonesia/.test(text)) {
    return 'HIGH';
  }
  if (/stock|market|oil|dollar|euro|yen|gdp|saham|ihsg|pasar|minyak|ekonomi/.test(text)) {
    return 'MEDIUM';
  }
  return 'LOW';
}

function isTranslationVerifiedIndonesian(item: MacroNewsItem): boolean {
  if (isNativeIndonesianFeed(item.source)) return true;
  const cached = translationCache.get(item.id);
  if (!cached) return false;
  if (cached.indonesianTitle.trim().toLowerCase() === item.originalTitle.trim().toLowerCase()) {
    return false;
  }
  return (
    isLikelyIndonesianText(cached.indonesianTitle) ||
    isLikelyIndonesianText(`${cached.indonesianTitle} ${cached.indonesianSummary}`)
  );
}

function rebuildIndonesianNewsCache(): void {
  const ready: MacroNewsItem[] = [];
  for (const raw of rawPoolById.values()) {
    if (isNativeIndonesianFeed(raw.source)) {
      ready.push({
        ...raw,
        indonesianTitle: raw.originalTitle,
        indonesianSummary: raw.summary || raw.originalTitle,
      });
      continue;
    }
    const cached = translationCache.get(raw.id);
    if (cached && isTranslationVerifiedIndonesian(raw)) {
      ready.push({
        ...raw,
        indonesianTitle: cached.indonesianTitle,
        indonesianSummary: cached.indonesianSummary,
      });
    }
  }
  newsCache = mergeAndSortRealtimeNews(ready, 60);
  newsLastUpdated = new Date().toISOString();
}

function getUntranslatedRawItems(limit = 25): MacroNewsItem[] {
  const now = Date.now();
  const candidates = Array.from(rawPoolById.values())
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 80);

  const pending: MacroNewsItem[] = [];
  for (const item of candidates) {
    if (isNativeIndonesianFeed(item.source)) continue;
    if (isTranslationVerifiedIndonesian(item)) continue;
    const cooldownUntil = retryCooldownById.get(item.id) || 0;
    if (cooldownUntil > now) continue;
    pending.push(item);
    if (pending.length >= limit) break;
  }
  return pending;
}

function triggerBackgroundTranslationWorker() {
  if (translationWorkerRunning) return;
  if (Date.now() < translationWorkerNextAllowedMs) return;

  const pending = getUntranslatedRawItems(8);
  if (pending.length === 0) return;

  translationWorkerRunning = true;
  void (async () => {
    try {
      const translatedMap = await translateNewsBatch(pending);
      let applied = 0;
      const now = Date.now();
      for (const item of pending) {
        const res = translatedMap[item.id];
        if (
          res?.indonesianTitle &&
          !hasCorruptJsonBleed(res.indonesianTitle) &&
          !hasCorruptJsonBleed(res.indonesianSummary || '') &&
          res.indonesianTitle.trim().toLowerCase() !== item.originalTitle.trim().toLowerCase() &&
          (isLikelyIndonesianText(res.indonesianTitle) ||
            isLikelyIndonesianText(`${res.indonesianTitle} ${res.indonesianSummary}`))
        ) {
          translationCache.set(item.id, {
            indonesianTitle: res.indonesianTitle.trim(),
            indonesianSummary: (res.indonesianSummary || res.indonesianTitle).trim(),
            updatedAt: now,
          });
          retryCooldownById.delete(item.id);
          applied++;
        } else {
          // Retry briefly after 8s if a single row came back unchanged
          retryCooldownById.set(item.id, now + 8000);
        }
      }

      if (applied > 0) {
        scheduleSaveTranslationDiskCache();
        rebuildIndonesianNewsCache();
        onNewsTranslatedCallback?.(getNewsSnapshot());
      }
      translationWorkerNextAllowedMs = Date.now() + 800;
    } catch (err) {
      console.error('[MacroNews] Background Gemini translation error:', err instanceof Error ? err.message : err);
      translationWorkerNextAllowedMs = Date.now() + 5000;
    } finally {
      translationWorkerRunning = false;
      // If more untranslated items remain in the active pool, schedule next batch smoothly
      if (getUntranslatedRawItems(1).length > 0 && Date.now() >= translationWorkerNextAllowedMs) {
        setTimeout(triggerBackgroundTranslationWorker, 900);
      }
    }
  })();
}

export async function translateRemainingPoolItems(limit = 8): Promise<{
  items: MacroNewsItem[];
  lastUpdated: string;
  feedStatus: { source: string; ok: boolean; error?: string }[];
}> {
  const candidates = Array.from(rawPoolById.values())
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .filter((item) => !isNativeIndonesianFeed(item.source) && !isTranslationVerifiedIndonesian(item))
    .slice(0, limit);

  if (candidates.length > 0) {
    const translatedMap = await translateNewsBatch(candidates);
    const now = Date.now();
    for (const [id, val] of Object.entries(translatedMap)) {
      const orig = rawPoolById.get(id);
      if (
        val.indonesianTitle &&
        (!orig || val.indonesianTitle.trim().toLowerCase() !== orig.originalTitle.trim().toLowerCase()) &&
        (isLikelyIndonesianText(val.indonesianTitle) ||
          isLikelyIndonesianText(`${val.indonesianTitle} ${val.indonesianSummary}`))
      ) {
        translationCache.set(id, {
          indonesianTitle: val.indonesianTitle.trim(),
          indonesianSummary: (val.indonesianSummary || val.indonesianTitle).trim(),
          updatedAt: now,
        });
        retryCooldownById.delete(id);
      }
    }
    scheduleSaveTranslationDiskCache();
    rebuildIndonesianNewsCache();
    onNewsTranslatedCallback?.(getNewsSnapshot());
  }

  return getNewsSnapshot();
}

export function getNewsSnapshot(): {
  items: MacroNewsItem[];
  lastUpdated: string;
  feedStatus: { source: string; ok: boolean; error?: string }[];
} {
  const orderedFeeds = [...FAST_REALTIME_FEEDS, ...SECONDARY_FEEDS];
  const feedStatus = orderedFeeds
    .map((f) => feedStatusBySource.get(f.name))
    .filter((s): s is { source: string; ok: boolean; error?: string } => Boolean(s));

  return {
    items: newsCache,
    lastUpdated: newsLastUpdated || new Date().toISOString(),
    feedStatus,
  };
}

export function getCalendarSnapshot(): {
  events: EconomicEvent[];
  lastUpdated: string;
  sourceStatus: { source: string; ok: boolean; error: string };
} {
  return {
    events: calendarCache,
    lastUpdated: calendarLastUpdated || new Date().toISOString(),
    sourceStatus: calendarSourceStatus,
  };
}

async function pullFeedList(feeds: FeedDef[], rssClient: Parser) {
  await Promise.all(
    feeds.map(async (feed) => {
      try {
        const parsed = await rssClient.parseURL(feed.url);
        feedStatusBySource.set(feed.name, { source: feed.name, ok: true });
        for (const entry of (parsed.items || []).slice(0, 8)) {
          const originalTitle = decodeHtmlEntities(entry.title || '');
          if (!originalTitle) continue;
          const url = (entry.link || '').trim();
          const id = crypto
            .createHash('sha1')
            .update(`${feed.name}:${originalTitle}:${url}`)
            .digest('hex')
            .slice(0, 16);

          const prev = rawPoolById.get(id) || newsCache.find((n) => n.id === id);
          const rawSummary = decodeHtmlEntities(
            (entry.contentSnippet || entry.content || entry.summary || '').replace(/<[^>]+>/g, ' ')
          ).slice(0, 360);

          const publishedAtRaw = entry.isoDate || entry.pubDate || new Date().toISOString();
          const parsedDate = new Date(publishedAtRaw);
          const safePublishedIso = Number.isNaN(parsedDate.getTime())
            ? new Date().toISOString()
            : parsedDate.toISOString();

          const cachedTrans = translationCache.get(id);
          const nativeId = isNativeIndonesianFeed(feed.name);

          const item: MacroNewsItem = {
            id,
            originalTitle,
            indonesianTitle: nativeId
              ? originalTitle
              : cachedTrans?.indonesianTitle || prev?.indonesianTitle || originalTitle,
            summary: rawSummary || originalTitle,
            indonesianSummary: nativeId
              ? rawSummary || originalTitle
              : cachedTrans?.indonesianSummary || prev?.indonesianSummary || rawSummary || originalTitle,
            source: feed.name,
            publishedAt: safePublishedIso,
            url,
            category: classifyCategory(originalTitle, rawSummary, feed.defaultCategory),
            urgency: classifyUrgency(originalTitle, rawSummary),
            impactAnalysis: prev?.impactAnalysis,
          };

          rawPoolById.set(id, item);

          if (nativeId && !cachedTrans) {
            translationCache.set(id, {
              indonesianTitle: originalTitle,
              indonesianSummary: rawSummary || originalTitle,
              updatedAt: Date.now(),
            });
          }
        }
      } catch (err) {
        feedStatusBySource.set(feed.name, {
          source: feed.name,
          ok: false,
          error: err instanceof Error ? err.message : 'Feed timeout',
        });
      }
    })
  );
}

export async function fetchMacroNews(force = false): Promise<{
  items: MacroNewsItem[];
  lastUpdated: string;
  feedStatus: { source: string; ok: boolean; error?: string }[];
}> {
  if (!force && newsCache.length > 0 && Date.now() - lastNewsFetchMs < 850) {
    return getNewsSnapshot();
  }

  if (newsFetchInFlight) {
    return newsFetchInFlight;
  }

  newsFetchInFlight = (async () => {
    const now = Date.now();
    const shouldFetchSecondary = now - lastSecondaryFetchMs >= 12000 || rawPoolById.size === 0;

    if (shouldFetchSecondary) {
      lastSecondaryFetchMs = now;
      await Promise.all([
        pullFeedList(FAST_REALTIME_FEEDS, fastParser),
        pullFeedList(SECONDARY_FEEDS, secondaryParser),
      ]);
    } else {
      await pullFeedList(FAST_REALTIME_FEEDS, fastParser);
    }

    // Prune rawPoolById cleanly to keep memory bounded to the newest 160 articles
    if (rawPoolById.size > 160) {
      const sorted = Array.from(rawPoolById.values())
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
        .slice(0, 140);
      rawPoolById.clear();
      for (const item of sorted) rawPoolById.set(item.id, item);
    }

    lastNewsFetchMs = Date.now();
    rebuildIndonesianNewsCache();
    triggerBackgroundTranslationWorker();

    return getNewsSnapshot();
  })();

  try {
    return await newsFetchInFlight;
  } finally {
    newsFetchInFlight = null;
  }
}

export function updateNewsItemAnalysis(id: string, patch: Partial<MacroNewsItem>) {
  const raw = rawPoolById.get(id);
  if (raw) {
    rawPoolById.set(id, { ...raw, ...patch });
  }
  const idx = newsCache.findIndex((n) => n.id === id);
  if (idx !== -1) {
    newsCache[idx] = { ...newsCache[idx], ...patch };
  }
  if (patch.indonesianTitle || patch.indonesianSummary) {
    const target = raw || newsCache[idx];
    if (target) {
      translationCache.set(id, {
        indonesianTitle: patch.indonesianTitle || target.indonesianTitle,
        indonesianSummary: patch.indonesianSummary || target.indonesianSummary,
        updatedAt: Date.now(),
      });
      scheduleSaveTranslationDiskCache();
      rebuildIndonesianNewsCache();
    }
  }
}

export function getNewsItemById(id: string): MacroNewsItem | undefined {
  return newsCache.find((n) => n.id === id) || rawPoolById.get(id);
}

// ==========================================
// ECONOMIC CALENDAR PRO (Forex Factory / FairEconomy Public Feed)
// ==========================================
const CURRENCY_TO_COUNTRY: Record<string, string> = {
  USD: 'United States',
  EUR: 'Eurozone',
  GBP: 'United Kingdom',
  JPY: 'Japan',
  AUD: 'Australia',
  CAD: 'Canada',
  CHF: 'Switzerland',
  NZD: 'New Zealand',
  CNY: 'China',
  IDR: 'Indonesia',
};

function computeVariance(actual: string, forecast: string): string | undefined {
  const a = parseFloat(actual.replace(/[^0-9.-]/g, ''));
  const f = parseFloat(forecast.replace(/[^0-9.-]/g, ''));
  if (Number.isNaN(a) || Number.isNaN(f)) return undefined;
  const diff = a - f;
  if (Math.abs(diff) < 1e-6) return '0.0 (In-line)';
  const sign = diff > 0 ? '+' : '';
  return `${sign}${diff.toFixed(2)}`;
}

export async function fetchEconomicCalendar(force = false): Promise<{
  events: EconomicEvent[];
  lastUpdated: string;
  sourceStatus: { source: string; ok: boolean; error: string };
}> {
  if (!force && calendarCache.length > 0 && Date.now() - lastCalendarFetchMs < 300000) {
    return { events: calendarCache, lastUpdated: calendarLastUpdated, sourceStatus: calendarSourceStatus };
  }

  const existingInterpretations = new Map(
    calendarCache.filter((e) => e.interpretation).map((e) => [e.id, e.interpretation])
  );

  const urls = [
    'https://nfs.faireconomy.media/ff_calendar_thisweek.json',
    'https://nfs.faireconomy.media/ff_calendar_nextweek.json',
  ];

  const collected: EconomicEvent[] = [];
  let anyOk = false;
  let lastError = '';

  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'SuryaBaffetTerminal/1.0' },
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        anyOk = true;
        for (const item of data) {
          const title = String(item.title || '').trim();
          const currency = String(item.country || 'USD').toUpperCase();
          const dateIso = item.date ? new Date(item.date).toISOString() : new Date().toISOString();
          const id = crypto
            .createHash('sha1')
            .update(`${title}:${currency}:${dateIso}`)
            .digest('hex')
            .slice(0, 14);
          const impactRaw = String(item.impact || 'Low');
          const impact = impactRaw === 'High' ? 'High' : impactRaw === 'Medium' ? 'Medium' : 'Low';
          const actual = String(item.actual || '').trim();
          const forecast = String(item.forecast || '').trim();
          const previous = String(item.previous || '').trim();

          let category = 'Macro Release';
          const lower = title.toLowerCase();
          if (/cpi|pce|ppi|inflation/.test(lower)) category = 'Inflation';
          else if (/fomc|rate|fed|ecb|boj|boe|speech|minutes/.test(lower)) category = 'Central Bank';
          else if (/payroll|nfp|unemployment|jobless|employment|adp/.test(lower)) category = 'Employment';
          else if (/pmi|ism|gdp|retail sales|durable/.test(lower)) category = 'Growth & Activity';

          collected.push({
            id,
            title,
            country: CURRENCY_TO_COUNTRY[currency] || currency,
            currency,
            dateIso,
            impact,
            category,
            previous: previous || '--',
            forecast: forecast || '--',
            actual: actual || '--',
            variance: actual && forecast ? computeVariance(actual, forecast) : undefined,
            source: 'Forex Factory Feed',
            interpretation: existingInterpretations.get(id),
          });
        }
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Calendar feed error';
    }
  }

  if (anyOk && collected.length > 0) {
    calendarCache = collected.sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());
    calendarLastUpdated = new Date().toISOString();
    lastCalendarFetchMs = Date.now();
    calendarSourceStatus = { source: 'Forex Factory / FairEconomy Feed', ok: true, error: '' };
  } else {
    calendarSourceStatus = {
      source: 'Forex Factory / FairEconomy Feed',
      ok: false,
      error: lastError || 'Unable to reach calendar feed',
    };
  }

  return {
    events: calendarCache,
    lastUpdated: calendarLastUpdated || new Date().toISOString(),
    sourceStatus: calendarSourceStatus,
  };
}

export function getCalendarEventById(id: string): EconomicEvent | undefined {
  return calendarCache.find((e) => e.id === id);
}

export function updateCalendarEventInterpretation(id: string, interpretation: EconomicEvent['interpretation']) {
  const idx = calendarCache.findIndex((e) => e.id === id);
  if (idx !== -1) {
    calendarCache[idx] = { ...calendarCache[idx], interpretation };
  }
}
