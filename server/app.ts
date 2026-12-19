import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import {
  fetchChartHistory,
  getCachedQuotesMap,
  getQuotesForSymbols,
  refreshAllQuotes,
} from './marketData';
import {
  fetchEconomicCalendar,
  fetchMacroNews,
  getCalendarEventById,
  getCalendarSnapshot,
  getNewsItemById,
  getNewsSnapshot,
  translateRemainingPoolItems,
  updateCalendarEventInterpretation,
  updateNewsItemAnalysis,
} from './newsAndCalendar';
import {
  interpretEconomicEvent,
  runSuryaAiChat,
  translateAndAnalyzeNews,
} from './ai';
import {
  clearMt5CredentialCache,
  createDefaultMt5Config,
  createDefaultMt5Telemetry,
  findWorkspaceByMt5Credentials,
  getTierLimits,
  getUserById,
  getWorkspace,
  hashPassword,
  isMt5BrowserActive,
  markMt5BrowserActive,
  sanitizeMt5Config,
  saveStore,
  saveStoreAsync,
  syncStoreFromCloudKv,
  updateUserAccount,
  upsertGoogleUser,
  type UserWorkspace,
} from './store';
import {
  executeMetaApiTradeIfConfigured,
  generateMql5BridgeEa,
  isValidMt5Login,
  maskMt5KeyHint,
  resolveBrokerSymbol,
} from './mt5';
import {
  computeOrderLatency,
  generateOrderRequestId,
} from '../src/lib/executionMetrics';
import {
  calcATR,
  calcEMA,
  calcMACD,
  calcPivotPoints,
  calcRSI,
  calcVolumeProfile,
  detectMarketStructure,
  detectSupportResistance,
} from '../src/lib/indicators';
import { getInstrument } from '../src/lib/instruments';
import type {
  ChartAppearance,
  Mt5AccountTelemetry,
  Mt5LivePosition,
  Mt5OrderAction,
  Mt5OrderCommand,
  Timeframe,
} from '../src/types/terminal';
import firebaseAppletConfig from '../firebase-applet-config.json';

function computeLiveMt5Telemetry(ws: UserWorkspace): Mt5AccountTelemetry {
  const base = ws.mt5Telemetry || createDefaultMt5Telemetry();
  const lastMs = base.lastHeartbeatAt ? Date.parse(base.lastHeartbeatAt) : 0;
  const isFresh = Boolean(base.connected && lastMs > 0 && Date.now() - lastMs <= 45_000);
  return {
    ...base,
    connected: isFresh,
    metaApiConfigured: Boolean(process.env.METAAPI_TOKEN?.trim()),
  };
}

function sanitizeIncomingMt5Positions(raw: unknown): Mt5LivePosition[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const result: Mt5LivePosition[] = [];
  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    const ticket = Number(p.ticket);
    const symbol = typeof p.symbol === 'string' ? p.symbol.trim().slice(0, 32) : '';
    const volume = Number(p.volume);
    const openPrice = Number(p.openPrice);
    const currentPrice = Number(p.currentPrice);
    const profit = Number(p.profit);
    if (!Number.isFinite(ticket) || ticket <= 0 || !symbol) continue;
    result.push({
      ticket: Math.trunc(ticket),
      symbol,
      side: p.side === 'SHORT' ? 'SHORT' : 'LONG',
      volume: Number.isFinite(volume) ? volume : 0,
      openPrice: Number.isFinite(openPrice) ? openPrice : 0,
      currentPrice: Number.isFinite(currentPrice) ? currentPrice : 0,
      stopLoss: Number.isFinite(Number(p.stopLoss)) ? Number(p.stopLoss) : 0,
      takeProfit: Number.isFinite(Number(p.takeProfit)) ? Number(p.takeProfit) : 0,
      profit: Number.isFinite(profit) ? profit : 0,
      swap: Number.isFinite(Number(p.swap)) ? Number(p.swap) : 0,
      openedAt: typeof p.openedAt === 'string' ? p.openedAt.slice(0, 40) : undefined,
      comment: typeof p.comment === 'string' ? p.comment.slice(0, 64) : undefined,
    });
  }
  return result;
}

function applyMt5TelemetryPayload(
  ws: UserWorkspace,
  b: Record<string, unknown>,
  nowIso: string
): { hasMetrics: boolean; metricsChanged: boolean } {
  const prev = ws.mt5Telemetry || createDefaultMt5Telemetry();
  const nextBalance = Number.isFinite(Number(b.balance)) ? Number(b.balance) : prev.balance;
  const nextEquity = Number.isFinite(Number(b.equity)) ? Number(b.equity) : prev.equity;
  const nextFloating = Number.isFinite(Number(b.floatingProfit))
    ? Number(b.floatingProfit)
    : prev.floatingProfit;
  const nextMargin = Number.isFinite(Number(b.margin)) ? Number(b.margin) : prev.margin;
  const nextMarginFree = Number.isFinite(Number(b.marginFree)) ? Number(b.marginFree) : prev.marginFree;
  const nextMarginLevel = Number.isFinite(Number(b.marginLevel))
    ? Number(b.marginLevel)
    : prev.marginLevel;
  const nextOpenCount = Number.isFinite(Number(b.openPositionsCount))
    ? Math.trunc(Number(b.openPositionsCount))
    : prev.openPositionsCount;
  const parsedPositions = sanitizeIncomingMt5Positions(b.positions);
  const nextPositions = parsedPositions !== undefined ? parsedPositions : prev.positions;

  const hasMetrics =
    Number.isFinite(Number(b.balance)) ||
    Number.isFinite(Number(b.equity)) ||
    Number.isFinite(Number(b.floatingProfit)) ||
    Number.isFinite(Number(b.marginFree)) ||
    Number.isFinite(Number(b.openPositionsCount)) ||
    parsedPositions !== undefined;

  const positionsChanged =
    parsedPositions !== undefined &&
    JSON.stringify(prev.positions || []) !== JSON.stringify(parsedPositions);

  const metricsChanged =
    nextBalance !== prev.balance ||
    nextEquity !== prev.equity ||
    nextFloating !== prev.floatingProfit ||
    nextMargin !== prev.margin ||
    nextMarginFree !== prev.marginFree ||
    nextOpenCount !== prev.openPositionsCount ||
    positionsChanged;

  ws.mt5Telemetry = {
    ...prev,
    connected: true,
    lastHeartbeatAt: nowIso,
    brokerServer: typeof b.brokerServer === 'string' && b.brokerServer ? b.brokerServer.slice(0, 80) : prev.brokerServer,
    accountName: typeof b.accountName === 'string' && b.accountName ? b.accountName.slice(0, 80) : prev.accountName,
    currency: typeof b.currency === 'string' && b.currency ? b.currency.slice(0, 12) : prev.currency,
    balance: nextBalance,
    equity: nextEquity,
    floatingProfit: nextFloating,
    margin: nextMargin,
    marginFree: nextMarginFree,
    marginLevel: nextMarginLevel,
    openPositionsCount: nextOpenCount,
    positions: nextPositions,
    terminalVersion:
      b.terminalVersion !== undefined && b.terminalVersion !== ''
        ? String(b.terminalVersion).slice(0, 32)
        : prev.terminalVersion,
    metaApiConfigured: Boolean(process.env.METAAPI_TOKEN?.trim()),
  };

  return { hasMetrics, metricsChanged };
}

let firebaseApiKey = (firebaseAppletConfig as { apiKey?: string })?.apiKey || '';
if (!firebaseApiKey) {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      firebaseApiKey = cfg?.apiKey || '';
    }
  } catch {
    // Optional config lookup
  }
}

const verifiedGoogleTokenCache = new Map<string, { uid: string; expiresAt: number }>();

async function verifyGoogleBearerToken(token: string): Promise<string | null> {
  const cached = verifiedGoogleTokenCache.get(token);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.uid;
  }

  // 1. Verify Google OAuth access token via Google UserInfo
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const info = (await res.json()) as { sub?: string; email?: string; name?: string; picture?: string };
      if (info?.sub && info?.email) {
        const uid = `google_${info.sub}`;
        upsertGoogleUser({
          id: uid,
          email: info.email,
          name: info.name || info.email.split('@')[0],
          avatarUrl: info.picture,
        });
        verifiedGoogleTokenCache.set(token, { uid, expiresAt: Date.now() + 1000 * 60 * 10 });
        return uid;
      }
    }
  } catch {
    // Fallback to Firebase ID token lookup
  }

  // 2. Fallback: Firebase ID token verification via Identity Toolkit REST API
  if (firebaseApiKey) {
    try {
      const fbRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      });
      if (fbRes.ok) {
        const fbData = (await fbRes.json()) as {
          users?: { localId: string; email?: string; displayName?: string; photoUrl?: string }[];
        };
        const u = fbData.users?.[0];
        if (u?.localId && u?.email) {
          const uid = `google_${u.localId}`;
          upsertGoogleUser({
            id: uid,
            email: u.email,
            name: u.displayName || u.email.split('@')[0],
            avatarUrl: u.photoUrl,
          });
          verifiedGoogleTokenCache.set(token, { uid, expiresAt: Date.now() + 1000 * 60 * 10 });
          return uid;
        }
      }
    } catch {
      // Unverified token
    }
  }

  return null;
}

async function resolveRequestUserId(req: express.Request): Promise<string> {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token) {
      const uid = await verifyGoogleBearerToken(token);
      if (uid) return uid;
    }
  }
  return 'guest';
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  // ==========================================
  // 1. GOOGLE AUTH & USER PROFILE API
  // ==========================================
  app.get('/api/auth/me', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      if (!user) {
        res.status(401).json({ error: 'Invalid Google session' });
        return;
      }
      const workspace = getWorkspace(uid);
      res.json({
        user,
        limits: getTierLimits(user.tier),
        isGuest: uid === 'guest',
        notificationSettings: workspace.notificationSettings,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Auth lookup failed' });
    }
  });

  app.patch('/api/auth/profile', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const { name, tier, timezone, notificationSettings } = req.body || {};
      const updated = updateUserAccount(uid, { name, tier, timezone });
      const ws = getWorkspace(uid);
      if (notificationSettings) {
        ws.notificationSettings = { ...ws.notificationSettings, ...notificationSettings };
        saveStore();
      }
      res.json({
        user: updated,
        limits: getTierLimits(updated.tier),
        notificationSettings: ws.notificationSettings,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Profile update failed' });
    }
  });

  // ==========================================
  // 2. REAL-TIME MARKET DATA & HISTORY API
  // ==========================================
  app.get('/api/market/quotes', async (req, res) => {
    try {
      const symbolsParam =
        typeof req.query.symbols === 'string' ? req.query.symbols.split(',').filter(Boolean) : undefined;
      if (req.query.refresh === '1') {
        await refreshAllQuotes();
      }
      const quotes = await getQuotesForSymbols(symbolsParam);
      res.json({ quotes, serverTime: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Market data error' });
    }
  });

  app.get('/api/market/history', async (req, res) => {
    try {
      const symbol = String(req.query.symbol || 'XAUUSD').toUpperCase();
      const timeframe = String(req.query.timeframe || '1h') as Timeframe;
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || 'PRO');
      const rawLimit = Number(req.query.limit || 2500);
      const requestedLimit = Math.min(
        Math.max(100, Number.isFinite(rawLimit) ? rawLimit : 2500),
        Math.max(2500, limits.historicalBars)
      );
      const endTimeRaw = Number(req.query.endTime);
      const endTimeSec = Number.isFinite(endTimeRaw) && endTimeRaw > 0 ? endTimeRaw : undefined;
      const beforeRaw = Number(req.query.before);
      const beforeSec = Number.isFinite(beforeRaw) && beforeRaw > 0 ? beforeRaw : undefined;

      const result = await fetchChartHistory(symbol, timeframe, requestedLimit, endTimeSec, beforeSec);
      res.json({ symbol, timeframe: result.effectiveTimeframe || timeframe, ...result });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'History error' });
    }
  });

  app.get('/api/market/providers', (_req, res) => {
    res.json({
      providers: [
        { id: 'swissquote', name: 'Swissquote Live BBO Spot (FX & XAU/XAG)', configured: true, status: 'Active 1s Spot Feed' },
        { id: 'binance', name: 'Binance Vision Spot (WS + REST)', configured: true, status: 'Active for Crypto' },
        { id: 'yahoo', name: 'Yahoo Finance Public Feed', configured: true, status: 'Active for Indices/Stocks/Bonds' },
        { id: 'twelvedata', name: 'Twelve Data Commercial Adapter', configured: Boolean(process.env.TWELVE_DATA_API_KEY), status: process.env.TWELVE_DATA_API_KEY ? 'Configured' : 'API Key Optional' },
        { id: 'finnhub', name: 'Finnhub Commercial Adapter', configured: Boolean(process.env.FINNHUB_API_KEY), status: process.env.FINNHUB_API_KEY ? 'Configured' : 'API Key Optional' },
        { id: 'polygon', name: 'Polygon.io Institutional Adapter', configured: Boolean(process.env.POLYGON_API_KEY), status: process.env.POLYGON_API_KEY ? 'Configured' : 'API Key Optional' },
        { id: 'oanda', name: 'OANDA v20 FX Adapter', configured: Boolean(process.env.OANDA_API_KEY), status: process.env.OANDA_API_KEY ? 'Configured' : 'API Key Optional' },
      ],
    });
  });

  // ==========================================
  // 3. MACRO RADAR & ECONOMIC CALENDAR PRO
  // ==========================================
  app.get('/api/news', async (req, res) => {
    try {
      const force = req.query.refresh === '1';
      const data = await fetchMacroNews(force);
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load macro news' });
    }
  });

  app.post('/api/news/translate-batch', async (_req, res) => {
    try {
      await fetchMacroNews(false);
      const latest = await translateRemainingPoolItems(8);
      res.json(latest);
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : 'AI translation unavailable' });
    }
  });

  app.post('/api/news/analyze', async (req, res) => {
    try {
      const { id } = req.body || {};
      let item = getNewsItemById(String(id));
      if (!item) {
        await fetchMacroNews(false);
        item = getNewsItemById(String(id));
      }
      if (!item) {
        res.status(404).json({ error: 'Berita tidak ditemukan di cache server. Silakan segarkan berita.' });
        return;
      }
      const analysis = await translateAndAnalyzeNews(item);
      updateNewsItemAnalysis(item.id, analysis);
      res.json({ item: getNewsItemById(item.id) });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : 'AI impact analysis failed' });
    }
  });

  app.get('/api/calendar', async (req, res) => {
    try {
      const force = req.query.refresh === '1';
      const data = await fetchEconomicCalendar(force);
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load calendar' });
    }
  });

  app.post('/api/calendar/interpret', async (req, res) => {
    try {
      const { id } = req.body || {};
      let ev = getCalendarEventById(String(id));
      if (!ev) {
        await fetchEconomicCalendar(false);
        ev = getCalendarEventById(String(id));
      }
      if (!ev) {
        res.status(404).json({ error: 'Acara kalender ekonomi tidak ditemukan.' });
        return;
      }
      const interpretation = await interpretEconomicEvent(ev);
      updateCalendarEventInterpretation(ev.id, interpretation);
      res.json({ event: getCalendarEventById(ev.id) });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : 'AI interpretation failed' });
    }
  });

  // ==========================================
  // 4. SURYA AI ASSISTANT (CONVERSATION MEMORY + LIVE DATA + MULTIMODAL)
  // ==========================================
  app.get('/api/ai/threads', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      res.json({ threads: ws.chatThreads, usage: ws.aiDailyUsage });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load AI threads' });
    }
  });

  app.post('/api/ai/threads', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const title = String(req.body?.title || 'New Market Analysis');
      const thread = {
        id: `thread_${Date.now()}`,
        title,
        messages: [],
        updatedAt: new Date().toISOString(),
      };
      ws.chatThreads.unshift(thread);
      saveStore();
      res.json({ thread });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create AI thread' });
    }
  });

  app.post('/api/ai/chat', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || 'PRO');
      const ws = getWorkspace(uid);

      const today = new Date().toISOString().slice(0, 10);
      if (ws.aiDailyUsage.date !== today) {
        ws.aiDailyUsage = { date: today, count: 0 };
      }
      if (ws.aiDailyUsage.count >= limits.maxAiPerDay) {
        res.status(403).json({
          error: `Daily Surya AI quota (${limits.maxAiPerDay} messages) reached for ${user?.tier} tier. Upgrade in Settings to continue.`,
        });
        return;
      }

      const {
        threadId,
        message,
        history: clientHistory,
        threadTitle,
        imageBase64,
        imageMimeType,
        useSearch,
        activeSymbol: rawActiveSymbol,
        activeTimeframe: rawActiveTf,
      } = req.body || {};
      if (!message || !String(message).trim()) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

      const activeSymbol =
        typeof rawActiveSymbol === 'string' && rawActiveSymbol.trim()
          ? rawActiveSymbol.trim().toUpperCase().slice(0, 24)
          : 'XAUUSD';
      const validTimeframes: Timeframe[] = ['1m', '3m', '5m', '15m', '30m', '45m', '1h', '2h', '4h', '1D', '1W', '1M'];
      const activeTimeframe: Timeframe = validTimeframes.includes(rawActiveTf) ? rawActiveTf : '1h';

      let thread = ws.chatThreads.find((t) => t.id === threadId);
      if (!thread) {
        const restoredMessages = Array.isArray(clientHistory)
          ? clientHistory
              .slice(-16)
              .filter(
                (m: any) =>
                  m &&
                  (m.role === 'user' || m.role === 'assistant') &&
                  typeof m.content === 'string'
              )
              .map((m: any, idx: number) => ({
                id: typeof m.id === 'string' ? m.id : `restored_${Date.now()}_${idx}`,
                role: m.role as 'user' | 'assistant',
                content: String(m.content).slice(0, 6000),
                createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
              }))
          : [];
        thread = {
          id: typeof threadId === 'string' && threadId.trim() ? threadId.trim().slice(0, 80) : `thread_${Date.now()}`,
          title:
            typeof threadTitle === 'string' && threadTitle.trim()
              ? threadTitle.trim().slice(0, 64)
              : String(message).slice(0, 42),
          messages: restoredMessages,
          updatedAt: new Date().toISOString(),
        };
        ws.chatThreads.unshift(thread);
      }

      if (thread.messages.length === 0) {
        thread.title = String(message).slice(0, 42);
      }

      const userMsg = {
        id: `msg_${Date.now()}_u`,
        role: 'user' as const,
        content: String(message),
        imagePreview: imageBase64
          ? `data:${imageMimeType || 'image/png'};base64,${String(imageBase64).replace(/^data:[^;]+;base64,/, '')}`
          : undefined,
        createdAt: new Date().toISOString(),
      };

      // Warm live quotes/news/calendar lazily on serverless cold-starts
      if (Object.keys(getCachedQuotesMap()).length === 0) {
        await getQuotesForSymbols([activeSymbol, 'XAUUSD', 'DXY', 'EURUSD', 'BTCUSD', 'US10Y']).catch(() => {});
      }
      const quotes = getCachedQuotesMap();
      const newsData = getNewsSnapshot();
      if (newsData.items.length === 0) {
        await fetchMacroNews(false).catch(() => {});
      }
      const calData = getCalendarSnapshot();
      if (calData.events.length === 0) {
        fetchEconomicCalendar(false).catch(() => {});
      }

      // Compute real Technical & Smart Money Context for active symbol/timeframe
      let technicalContext = 'DATA_TIDAK_TERSEDIA — riwayat OHLCV belum tersedia.';
      try {
        const hist = await fetchChartHistory(activeSymbol, activeTimeframe, 200);
        if (hist.bars.length >= 20) {
          const bars = hist.bars;
          const dec = getInstrument(activeSymbol).decimals;
          const lastBar = bars[bars.length - 1];
          const ema20 = calcEMA(bars, 20);
          const ema50 = calcEMA(bars, 50);
          const ema200 = calcEMA(bars, 200);
          const rsi14 = calcRSI(bars, 14);
          const macd = calcMACD(bars, 12, 26, 9);
          const atr14 = calcATR(bars, 14);
          const pivots = calcPivotPoints(bars, 24);
          const sr = detectSupportResistance(bars, 80);
          const smc = detectMarketStructure(bars, 5);
          const vp = calcVolumeProfile(bars, 24);
          const poc = vp.find((b) => b.isPOC);

          const lastEma20 = ema20.at(-1)?.value;
          const lastEma50 = ema50.at(-1)?.value;
          const lastEma200 = ema200.at(-1)?.value;
          const lastRsi = rsi14.at(-1)?.value;
          const lastMacd = macd.macdLine.at(-1)?.value;
          const lastMacdSig = macd.signalLine.at(-1)?.value;
          const lastMacdHist = macd.histogram.at(-1)?.value;
          const lastAtr = atr14.at(-1)?.value;

          const recentEvents = smc.markers
            .slice(-4)
            .map((m) => `${m.text} (${m.position === 'aboveBar' ? 'Bullish High' : 'Bearish Low'})`)
            .join(', ');
          const activeZones = smc.zones
            .slice(-6)
            .map((z) => `${z.label} [${z.bottom.toFixed(dec)} - ${z.top.toFixed(dec)}]`)
            .join(', ');

          technicalContext = [
            `Last Close (${activeTimeframe}, ${hist.source}): ${lastBar.close.toFixed(dec)} (H ${lastBar.high.toFixed(dec)} / L ${lastBar.low.toFixed(dec)})`,
            `EMA(20): ${lastEma20 !== undefined ? lastEma20.toFixed(dec) : 'N/A'} | EMA(50): ${lastEma50 !== undefined ? lastEma50.toFixed(dec) : 'N/A'} | EMA(200): ${lastEma200 !== undefined ? lastEma200.toFixed(dec) : 'N/A'}`,
            `RSI(14): ${lastRsi !== undefined ? lastRsi.toFixed(2) : 'N/A'} | ATR(14): ${lastAtr !== undefined ? lastAtr.toFixed(dec) : 'N/A'}`,
            `MACD(12,26,9): Line ${lastMacd !== undefined ? lastMacd.toFixed(4) : 'N/A'} | Signal ${lastMacdSig !== undefined ? lastMacdSig.toFixed(4) : 'N/A'} | Hist ${lastMacdHist !== undefined ? lastMacdHist.toFixed(4) : 'N/A'}`,
            pivots
              ? `Pivots: P ${pivots.P.toFixed(dec)} | R1 ${pivots.R1.toFixed(dec)} | R2 ${pivots.R2.toFixed(dec)} | S1 ${pivots.S1.toFixed(dec)} | S2 ${pivots.S2.toFixed(dec)}`
              : 'Pivots: N/A',
            `S/R Levels: ${sr.length > 0 ? sr.map((v) => v.toFixed(dec)).join(', ') : 'N/A'}`,
            `Volume Profile POC: ${poc ? poc.priceMid.toFixed(dec) : 'N/A'}`,
            `Recent Structure (BOS/CHoCH): ${recentEvents || 'No recent structural break'}`,
            `Active SMC Zones (OB/FVG): ${activeZones || 'None detected'}`,
          ].join('\n');
        }
      } catch {
        // Keep safe fallback DATA_TIDAK_TERSEDIA
      }

      // Portfolio & MT5 Live Telemetry Context
      const openWebPositions = ws.positions.filter((p) => p.status === 'OPEN').slice(0, 6);
      const mt5Live = computeLiveMt5Telemetry(ws);
      const portfolioLines: string[] = [];
      if (mt5Live.connected) {
        portfolioLines.push(
          `MT5 Live (${ws.mt5Config.mt5Login}): Balance ${mt5Live.currency || '$'}${mt5Live.balance ?? 'N/A'} | Equity ${mt5Live.currency || '$'}${mt5Live.equity ?? 'N/A'} | Floating P/L ${mt5Live.floatingProfit ?? 'N/A'} | Free Margin ${mt5Live.marginFree ?? 'N/A'} | Open MT5 Pos: ${mt5Live.openPositionsCount ?? 0}`
        );
      } else {
        portfolioLines.push('MT5 Live: Tidak terhubung saat ini.');
      }
      if (openWebPositions.length > 0) {
        portfolioLines.push(
          `Open Web Positions (${openWebPositions.length}): ${openWebPositions
            .map((p) => `${p.symbol} ${p.side} ${p.lotSize}lot @ ${p.entryPrice} (SL ${p.stopLoss}, TP ${p.takeProfit})`)
            .join('; ')}`
        );
      } else {
        portfolioLines.push('Open Web Positions: 0');
      }

      const aiRes = await runSuryaAiChat({
        message: String(message),
        history: thread.messages.map((m) => ({ role: m.role, content: m.content })),
        imageBase64,
        imageMimeType,
        quotes,
        recentNews: getNewsSnapshot().items,
        upcomingEvents: calData.events,
        useSearch: Boolean(useSearch),
        activeSymbol,
        activeTimeframe,
        technicalContext,
        portfolioContext: portfolioLines.join('\n'),
      });

      const assistantMsg = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant' as const,
        content: aiRes.reply,
        modelUsed: aiRes.modelUsed,
        sources: aiRes.sources,
        createdAt: new Date().toISOString(),
      };

      thread.messages.push(userMsg, assistantMsg);
      thread.updatedAt = new Date().toISOString();
      ws.aiDailyUsage.count += 1;
      saveStore();

      res.json({ thread, assistantMsg, usage: ws.aiDailyUsage });
    } catch (err) {
      res.status(503).json({ error: err instanceof Error ? err.message : 'Surya AI failed to respond' });
    }
  });

  // ==========================================
  // 5. WATCHLISTS, LAYOUTS, DRAWINGS, PORTFOLIO, ALERTS
  // ==========================================
  app.get('/api/workspace', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      res.json({
        watchlists: ws.watchlists,
        layouts: ws.layouts,
        chartAppearance: ws.chartAppearance,
        drawings: ws.drawings,
        positions: ws.positions,
        alerts: ws.alerts,
        notifications: ws.notifications,
        notificationSettings: ws.notificationSettings,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Workspace load failed' });
    }
  });

  app.put('/api/workspace/appearance', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const appearance = req.body?.chartAppearance as ChartAppearance | undefined;
      if (!appearance || typeof appearance.background !== 'string') {
        res.status(400).json({ error: 'Invalid chart appearance payload' });
        return;
      }
      ws.chartAppearance = appearance;
      saveStore();
      res.json({ chartAppearance: ws.chartAppearance });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save appearance' });
    }
  });

  app.put('/api/workspace/watchlists', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || 'PRO');
      const ws = getWorkspace(uid);
      const watchlists = req.body?.watchlists;
      if (!Array.isArray(watchlists)) {
        res.status(400).json({ error: 'Invalid watchlists array' });
        return;
      }
      if (watchlists.length > limits.maxWatchlists) {
        res.status(403).json({ error: `Your ${user?.tier} tier allows up to ${limits.maxWatchlists} watchlists.` });
        return;
      }
      ws.watchlists = watchlists;
      saveStore();
      res.json({ watchlists: ws.watchlists });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save watchlists' });
    }
  });

  app.put('/api/workspace/layouts', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || 'PRO');
      const ws = getWorkspace(uid);
      const { layouts } = req.body || {};
      if (!Array.isArray(layouts)) {
        res.status(400).json({ error: 'Invalid layouts array' });
        return;
      }
      if (!limits.allowMultiLayout && layouts.some((l: any) => l.grid !== '1x1')) {
        res.status(403).json({ error: 'Multi-pane split layouts require PRO or INSTITUTIONAL tier.' });
        return;
      }
      ws.layouts = layouts;
      saveStore();
      res.json({ layouts: ws.layouts });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save layouts' });
    }
  });

  app.put('/api/workspace/drawings', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const { drawings } = req.body || {};
      if (!Array.isArray(drawings)) {
        res.status(400).json({ error: 'Invalid drawings array' });
        return;
      }
      ws.drawings = drawings;
      saveStore();
      res.json({ drawings: ws.drawings });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save drawings' });
    }
  });

  app.put('/api/workspace/positions', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const { positions } = req.body || {};
      if (!Array.isArray(positions)) {
        res.status(400).json({ error: 'Invalid positions array' });
        return;
      }
      ws.positions = positions;
      saveStore();
      res.json({ positions: ws.positions });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save positions' });
    }
  });

  app.put('/api/workspace/alerts', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const user = getUserById(uid);
      const limits = getTierLimits(user?.tier || 'PRO');
      const ws = getWorkspace(uid);
      const { alerts, notifications } = req.body || {};
      if (Array.isArray(alerts)) {
        if (alerts.length > limits.maxAlerts) {
          res.status(403).json({ error: `Your ${user?.tier} tier allows up to ${limits.maxAlerts} alerts.` });
          return;
        }
        ws.alerts = alerts;
      }
      if (Array.isArray(notifications)) {
        ws.notifications = notifications.slice(0, 100);
      }
      saveStore();
      res.json({ alerts: ws.alerts, notifications: ws.notifications });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save alerts' });
    }
  });

  // ==========================================
  // 6. MT5 AUTO-SYNC BRIDGE & ORDER QUEUE API
  // ==========================================
  app.use('/api/mt5', async (req, _res, next) => {
    const forceSync =
      req.method === 'PUT' ||
      req.method === 'DELETE' ||
      req.path === '/orders' ||
      req.path === '/restore' ||
      req.path === '/bridge/ack' ||
      req.query.refresh === '1';
    await syncStoreFromCloudKv({
      force: forceSync,
      minIntervalMs: req.path === '/bridge/poll' ? 150 : undefined,
    });
    next();
  });

  app.get('/api/mt5/config', async (req, res) => {
    try {
      markMt5BrowserActive();
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      res.json({
        config: sanitizeMt5Config(ws.mt5Config),
        telemetry: computeLiveMt5Telemetry(ws),
        orders: ws.mt5Orders.slice(0, 100),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load MT5 config' });
    }
  });

  app.put('/api/mt5/config', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const body = req.body || {};

      const mt5Login = String(body.mt5Login ?? '').trim();
      const rawKey = typeof body.mt5Key === 'string' ? body.mt5Key.trim() : '';
      const enabled = body.enabled !== undefined ? Boolean(body.enabled) : true;
      const symbolSuffix = String(body.symbolSuffix ?? ws.mt5Config.symbolSuffix ?? '').trim().slice(0, 16);
      const magicNumberRaw = Number(body.magicNumber ?? ws.mt5Config.magicNumber ?? 202605);
      const magicNumber = Number.isFinite(magicNumberRaw) && magicNumberRaw >= 0 ? Math.trunc(magicNumberRaw) : 202605;
      const slippageRaw = Number(body.slippagePoints ?? ws.mt5Config.slippagePoints ?? 30);
      const slippagePoints =
        Number.isFinite(slippageRaw) && slippageRaw >= 1 && slippageRaw <= 5000 ? Math.trunc(slippageRaw) : 30;
      const executionMode = body.executionMode === 'METAAPI_CLOUD' ? 'METAAPI_CLOUD' : 'BRIDGE_EA';
      const metaApiAccountId =
        typeof body.metaApiAccountId === 'string'
          ? body.metaApiAccountId.trim().slice(0, 80)
          : ws.mt5Config.metaApiAccountId || '';

      if (!isValidMt5Login(mt5Login)) {
        res.status(400).json({
          error: 'Kode Login MT5 tidak valid (gunakan 3-32 karakter angka/huruf tanpa spasi).',
        });
        return;
      }

      const hasExistingKey = Boolean(ws.mt5Config.secretHash && ws.mt5Config.secretSalt);
      if (!rawKey && !hasExistingKey) {
        res.status(400).json({ error: 'Kata Kunci MT5 wajib diisi untuk menghubungkan akun MT5.' });
        return;
      }
      if (rawKey && rawKey.length < 4) {
        res.status(400).json({ error: 'Kata Kunci MT5 minimal 4 karakter.' });
        return;
      }

      let secretHash = ws.mt5Config.secretHash;
      let secretSalt = ws.mt5Config.secretSalt;
      let keyHint = ws.mt5Config.keyHint;
      if (rawKey) {
        const hashed = hashPassword(rawKey);
        secretHash = hashed.hash;
        secretSalt = hashed.salt;
        keyHint = maskMt5KeyHint(rawKey);
      }

      ws.mt5Config = {
        enabled,
        mt5Login,
        secretHash,
        secretSalt,
        keyHint,
        symbolSuffix,
        magicNumber,
        slippagePoints,
        executionMode,
        metaApiAccountId,
        updatedAt: new Date().toISOString(),
      };
      clearMt5CredentialCache();
      await saveStoreAsync({ forceKv: true });

      res.json({
        config: sanitizeMt5Config(ws.mt5Config),
        cloudVerifier:
          secretHash && secretSalt
            ? { keyHash: secretHash, keySalt: secretSalt, keyHint: keyHint || '' }
            : undefined,
        telemetry: computeLiveMt5Telemetry(ws),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save MT5 config' });
    }
  });

  app.post('/api/mt5/restore', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      if (uid === 'guest') {
        res.status(401).json({ error: 'Google sign-in required to restore MT5 config.' });
        return;
      }
      const ws = getWorkspace(uid);
      const body = req.body || {};

      const mt5Login = String(body.mt5Login ?? '').trim();
      const keyHash = String(body.keyHash ?? '').trim();
      const keySalt = String(body.keySalt ?? '').trim();
      const keyHint = String(body.keyHint ?? '').trim().slice(0, 24);
      const enabled = body.enabled !== undefined ? Boolean(body.enabled) : true;
      const symbolSuffix = String(body.symbolSuffix ?? '').trim().slice(0, 16);
      const magicNumberRaw = Number(body.magicNumber ?? 202605);
      const magicNumber = Number.isFinite(magicNumberRaw) && magicNumberRaw >= 0 ? Math.trunc(magicNumberRaw) : 202605;
      const slippageRaw = Number(body.slippagePoints ?? 30);
      const slippagePoints =
        Number.isFinite(slippageRaw) && slippageRaw >= 1 && slippageRaw <= 5000 ? Math.trunc(slippageRaw) : 30;
      const executionMode = body.executionMode === 'METAAPI_CLOUD' ? 'METAAPI_CLOUD' : 'BRIDGE_EA';
      const metaApiAccountId =
        typeof body.metaApiAccountId === 'string' ? body.metaApiAccountId.trim().slice(0, 80) : '';

      if (!isValidMt5Login(mt5Login) || !/^[a-f0-9]{64,160}$/i.test(keyHash) || !/^[a-f0-9]{16,80}$/i.test(keySalt)) {
        res.status(400).json({ error: 'Invalid cloud MT5 bridge verifier.' });
        return;
      }

      ws.mt5Config = {
        enabled,
        mt5Login,
        secretHash: keyHash,
        secretSalt: keySalt,
        keyHint: keyHint || '••••',
        symbolSuffix,
        magicNumber,
        slippagePoints,
        executionMode,
        metaApiAccountId,
        updatedAt: new Date().toISOString(),
      };
      clearMt5CredentialCache();
      await saveStoreAsync({ forceKv: true });

      res.json({
        config: sanitizeMt5Config(ws.mt5Config),
        telemetry: computeLiveMt5Telemetry(ws),
        orders: ws.mt5Orders.slice(0, 100),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to restore MT5 config' });
    }
  });

  app.delete('/api/mt5/config', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      ws.mt5Config = {
        ...createDefaultMt5Config(),
        updatedAt: new Date().toISOString(),
      };
      ws.mt5Telemetry = createDefaultMt5Telemetry();
      clearMt5CredentialCache();
      await saveStoreAsync({ forceKv: true });
      res.json({
        config: sanitizeMt5Config(ws.mt5Config),
        telemetry: computeLiveMt5Telemetry(ws),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to clear MT5 config' });
    }
  });

  app.get('/api/mt5/orders', async (req, res) => {
    try {
      markMt5BrowserActive();
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      res.json({
        orders: ws.mt5Orders.slice(0, 100),
        telemetry: computeLiveMt5Telemetry(ws),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load MT5 orders' });
    }
  });

  app.post('/api/mt5/orders', async (req, res) => {
    const backendReceivedAt = new Date().toISOString();
    try {
      markMt5BrowserActive();
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const cfg = ws.mt5Config;
      if (!cfg?.enabled || !cfg.mt5Login || !cfg.secretHash) {
        res.status(400).json({
          error: 'MT5 Auto-Sync belum aktif. Isi Kode Login MT5 dan Kata Kunci MT5 di menu MT5 Auto-Sync.',
        });
        return;
      }

      const body = req.body || {};
      const rawRequestId =
        typeof body.requestId === 'string'
          ? body.requestId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96)
          : '';
      if (rawRequestId) {
        const existing = ws.mt5Orders.find((o) => o.requestId === rawRequestId);
        if (existing) {
          res.status(200).json({ order: existing, deduplicated: true });
          return;
        }
      }
      const requestId = rawRequestId || generateOrderRequestId();
      const clientClickedAt =
        typeof body.clientClickedAt === 'string' && Number.isFinite(Date.parse(body.clientClickedAt))
          ? new Date(Date.parse(body.clientClickedAt)).toISOString()
          : undefined;

      const validActions: Mt5OrderAction[] = ['OPEN', 'MODIFY_SLTP', 'CLOSE'];
      const action = validActions.includes(body.action) ? (body.action as Mt5OrderAction) : 'OPEN';
      const positionId = String(body.positionId || `pos_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const symbol = String(body.symbol || '').trim().toUpperCase().slice(0, 32);
      const side = body.side === 'SHORT' ? 'SHORT' : 'LONG';
      const lotSize = Number(body.lotSize);
      const entryPrice = Number(body.entryPrice);
      const stopLoss = Number(body.stopLoss ?? 0);
      const takeProfit = Number(body.takeProfit ?? 0);

      if (!symbol || !Number.isFinite(lotSize) || lotSize <= 0 || !Number.isFinite(entryPrice) || entryPrice < 0) {
        res.status(400).json({ error: 'Payload order MT5 tidak valid.' });
        return;
      }

      const requestedTicket = Number(body.mt5Ticket);
      const prevTicket =
        Number.isFinite(requestedTicket) && requestedTicket > 0
          ? Math.trunc(requestedTicket)
          : ws.mt5Orders.find(
              (o) => o.positionId === positionId && typeof o.mt5Ticket === 'number' && o.mt5Ticket > 0
            )?.mt5Ticket;

      const queuedAt = new Date().toISOString();
      const initialTimestamps = {
        ...(clientClickedAt ? { clientClickedAt } : {}),
        backendReceivedAt,
        queuedAt,
      };
      const order: Mt5OrderCommand = {
        id: `mt5o_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        requestId,
        positionId,
        mt5Login: cfg.mt5Login,
        action,
        symbol,
        side,
        lotSize,
        entryPrice,
        stopLoss: Number.isFinite(stopLoss) && stopLoss >= 0 ? stopLoss : 0,
        takeProfit: Number.isFinite(takeProfit) && takeProfit >= 0 ? takeProfit : 0,
        status: 'PENDING',
        ...(prevTicket ? { mt5Ticket: prevTicket } : {}),
        brokerMessage:
          cfg.executionMode === 'METAAPI_CLOUD'
            ? 'Submitting to MetaApi Cloud...'
            : 'Menunggu polling MT5 Bridge EA...',
        timestamps: initialTimestamps,
        latency: computeOrderLatency(initialTimestamps),
        createdAt: queuedAt,
        updatedAt: queuedAt,
      };

      if (cfg.executionMode === 'METAAPI_CLOUD') {
        const metaRes = await executeMetaApiTradeIfConfigured({
          metaApiAccountId: cfg.metaApiAccountId,
          symbolSuffix: cfg.symbolSuffix,
          order,
        });
        if (metaRes.attempted) {
          const doneIso = new Date().toISOString();
          order.status = metaRes.executed ? 'EXECUTED' : 'FAILED';
          if (metaRes.mt5Ticket) order.mt5Ticket = metaRes.mt5Ticket;
          order.brokerMessage = metaRes.brokerMessage.slice(0, 300);
          order.timestamps = {
            ...order.timestamps,
            mt5ReceivedAt: queuedAt,
            brokerConfirmedAt: doneIso,
            webUpdatedAt: doneIso,
          };
          order.latency = computeOrderLatency(order.timestamps);
          order.updatedAt = doneIso;
        }
      }

      ws.mt5Orders = [order, ...ws.mt5Orders].slice(0, 150);
      await saveStoreAsync({ forceKv: true });
      res.status(201).json({ order });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to queue MT5 order' });
    }
  });

  app.get('/api/mt5/ea-script', async (req, res) => {
    try {
      const uid = await resolveRequestUserId(req);
      const ws = getWorkspace(uid);
      const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
      const host = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
      const requestedOriginRaw = typeof req.query.origin === 'string' ? req.query.origin.trim() : '';

      let originUrl = '';
      if (requestedOriginRaw) {
        try {
          const parsed = new URL(requestedOriginRaw);
          if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            originUrl = parsed.origin;
          }
        } catch {
          // ignore malformed custom origin query param
        }
      }

      if (!originUrl) {
        const isLocalHost = !host || /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
        if (!isLocalHost) {
          originUrl = `${proto}://${host}`;
        } else {
          originUrl = process.env.APP_URL?.trim() || `${proto}://${host || 'localhost:3000'}`;
        }
      }

      // AI Studio developer preview URLs (ais-dev-*) require browser IAP cookies and block external MT5 EA requests;
      // normalize to the corresponding public Shared App URL (ais-pre-*) unless user explicitly entered another host.
      if (!requestedOriginRaw || /^https:\/\/ais-dev-/i.test(originUrl)) {
        originUrl = originUrl.replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-');
      }

      const code = generateMql5BridgeEa({
        originUrl,
        mt5Login: ws.mt5Config.mt5Login,
        symbolSuffix: ws.mt5Config.symbolSuffix,
        magicNumber: ws.mt5Config.magicNumber,
        slippagePoints: ws.mt5Config.slippagePoints,
      });
      res.json({ filename: 'SBT_MT5_AutoBridge.mq5', originUrl, code });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate MT5 EA script' });
    }
  });

  // External MT5 Terminal Bridge Routes (authenticated via X-MT5-Login + X-MT5-Key)
  app.post('/api/mt5/bridge/heartbeat', async (req, res) => {
    const mt5Login = String(req.headers['x-mt5-login'] || '');
    const mt5Key = String(req.headers['x-mt5-key'] || '');
    const match = findWorkspaceByMt5Credentials(mt5Login, mt5Key);
    if (!match) {
      res.status(401).json({ error: 'Invalid MT5 login or sync key.' });
      return;
    }

    const b = (req.body || {}) as Record<string, unknown>;
    const nowIso = new Date().toISOString();
    const { metricsChanged } = applyMt5TelemetryPayload(match.workspace, b, nowIso);
    await saveStoreAsync({ skipKv: !metricsChanged });
    res.json({ ok: true, serverTime: nowIso });
  });

  app.post('/api/mt5/bridge/poll', async (req, res) => {
    const mt5Login = String(req.headers['x-mt5-login'] || '');
    const mt5Key = String(req.headers['x-mt5-key'] || '');
    const match = findWorkspaceByMt5Credentials(mt5Login, mt5Key);
    if (!match) {
      res.status(401).json({ error: 'Invalid MT5 login or sync key.' });
      return;
    }

    const b = (req.body || {}) as Record<string, unknown>;
    const nowIso = new Date().toISOString();
    const { hasMetrics, metricsChanged } = applyMt5TelemetryPayload(match.workspace, b, nowIso);

    // Auto-reconcile any SENT (or duplicate PENDING OPEN) order whose SBT tag already exists in MT5 live positions,
    // and clearly fail SENT orders that received no broker ack after 15s of continued EA polling.
    let reconciled = false;
    const nowMs = Date.parse(nowIso);
    const livePositions = match.workspace.mt5Telemetry.positions || [];
    for (const ord of match.workspace.mt5Orders) {
      if (ord.status !== 'SENT' && ord.status !== 'PENDING') continue;
      if (ord.action === 'OPEN' && livePositions.length > 0) {
        const fullTag = `SBT:${ord.positionId}`;
        const truncTag = fullTag.slice(0, 31);
        const liveMatch = livePositions.find(
          (p) => p.comment === fullTag || p.comment === truncTag
        );
        if (liveMatch) {
          ord.status = 'EXECUTED';
          ord.mt5Ticket = liveMatch.ticket;
          if (liveMatch.openPrice > 0) ord.executedPrice = liveMatch.openPrice;
          ord.brokerMessage = `Tereksekusi #${liveMatch.ticket} (live sync MT5)`;
          ord.timestamps = {
            ...(ord.timestamps || {}),
            mt5ReceivedAt: ord.timestamps?.mt5ReceivedAt || nowIso,
            brokerConfirmedAt: nowIso,
          };
          ord.latency = computeOrderLatency(ord.timestamps);
          ord.updatedAt = nowIso;
          reconciled = true;
          continue;
        }
      }
      if (ord.status === 'SENT') {
        const sentAtMs = Date.parse(ord.timestamps?.mt5ReceivedAt || ord.updatedAt || '');
        if (Number.isFinite(sentAtMs) && nowMs - sentAtMs > 15_000) {
          ord.status = 'FAILED';
          ord.brokerMessage =
            'Order tidak terkonfirmasi oleh MT5 dalam 15 detik (cek tab Experts/Journal MT5 & tombol Algo Trading, lalu tekan Kirim Ulang).';
          ord.updatedAt = nowIso;
          reconciled = true;
        }
      }
    }

    // Dequeue ALL pending orders FIFO (oldest first, up to 10) in one poll so rapid double entries never stall
    const pendingOrders = [...match.workspace.mt5Orders]
      .reverse()
      .filter((o) => o.status === 'PENDING')
      .slice(0, 10);

    const recommendedPollMs = pendingOrders.length > 0 ? 250 : isMt5BrowserActive() ? 250 : 2000;

    if (pendingOrders.length === 0) {
      await saveStoreAsync({ skipKv: !(reconciled || (hasMetrics && metricsChanged)), forceKv: reconciled });
      res.json({ hasOrder: false, pollIntervalMs: recommendedPollMs });
      return;
    }

    for (const ord of pendingOrders) {
      ord.status = 'SENT';
      ord.timestamps = {
        ...(ord.timestamps || {}),
        mt5ReceivedAt: ord.timestamps?.mt5ReceivedAt || nowIso,
      };
      ord.latency = computeOrderLatency(ord.timestamps);
      ord.updatedAt = nowIso;
      ord.brokerMessage = 'Dikirim ke terminal MT5...';
    }
    await saveStoreAsync({ forceKv: true });

    const formattedOrders = pendingOrders.map((ord) => ({
      id: ord.id,
      requestId: ord.requestId,
      positionId: ord.positionId,
      action: ord.action,
      symbol: resolveBrokerSymbol(ord.symbol, match.workspace.mt5Config.symbolSuffix),
      side: ord.side,
      lotSize: ord.lotSize,
      entryPrice: ord.entryPrice,
      stopLoss: ord.stopLoss,
      takeProfit: ord.takeProfit,
      mt5Ticket: ord.mt5Ticket || 0,
    }));

    res.json({
      hasOrder: true,
      pollIntervalMs: recommendedPollMs,
      ...formattedOrders[0],
      orders: formattedOrders,
    });
  });

  app.post('/api/mt5/bridge/ack', async (req, res) => {
    const mt5Login = String(req.headers['x-mt5-login'] || '');
    const mt5Key = String(req.headers['x-mt5-key'] || '');
    const match = findWorkspaceByMt5Credentials(mt5Login, mt5Key);
    if (!match) {
      res.status(401).json({ error: 'Invalid MT5 login or sync key.' });
      return;
    }

    const b = (req.body || {}) as Record<string, unknown>;
    const orderId = String(b.orderId || '').trim();
    const order = match.workspace.mt5Orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'MT5 order command not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    if (b.telemetry && typeof b.telemetry === 'object') {
      applyMt5TelemetryPayload(match.workspace, b.telemetry as Record<string, unknown>, nowIso);
    }

    const executed = Boolean(b.executed);
    const ticketRaw = Number(b.mt5Ticket);
    const execPriceRaw = Number(b.executedPrice);
    order.status = executed ? 'EXECUTED' : 'FAILED';
    if (Number.isFinite(ticketRaw) && ticketRaw > 0) order.mt5Ticket = Math.trunc(ticketRaw);
    if (Number.isFinite(execPriceRaw) && execPriceRaw > 0) order.executedPrice = execPriceRaw;
    if (typeof b.brokerMessage === 'string' && b.brokerMessage.trim()) {
      order.brokerMessage = b.brokerMessage.trim().slice(0, 300);
    } else {
      order.brokerMessage = executed ? 'Tereksekusi di MT5' : 'Eksekusi MT5 gagal';
    }
    order.timestamps = {
      ...(order.timestamps || {}),
      mt5ReceivedAt: order.timestamps?.mt5ReceivedAt || nowIso,
      brokerConfirmedAt: nowIso,
    };
    order.latency = computeOrderLatency(order.timestamps);
    order.updatedAt = nowIso;
    await saveStoreAsync({ forceKv: true });

    res.json({ ok: true, order });
  });

  // Guarantee /api/* NEVER falls through to SPA HTML (prevents Unexpected token '<')
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });
  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(err?.status || 500).json({ error: err?.message || 'Internal API error' });
  });

  return app;
}
