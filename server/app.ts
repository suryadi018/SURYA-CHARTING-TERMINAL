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
  getTierLimits,
  getUserById,
  getWorkspace,
  saveStore,
  updateUserAccount,
  upsertGoogleUser,
} from './store';
import type { ChartAppearance, Timeframe } from '../src/types/terminal';

let firebaseApiKey = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    firebaseApiKey = cfg?.apiKey || '';
  }
} catch {
  // Optional config lookup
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
      const requestedLimit = Math.min(Number(req.query.limit || 1000), Math.max(1000, limits.historicalBars));
      const endTimeRaw = Number(req.query.endTime);
      const endTimeSec = Number.isFinite(endTimeRaw) && endTimeRaw > 0 ? endTimeRaw : undefined;

      const result = await fetchChartHistory(symbol, timeframe, requestedLimit, endTimeSec);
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

      const { threadId, message, history: clientHistory, threadTitle, imageBase64, imageMimeType, useSearch } = req.body || {};
      if (!message || !String(message).trim()) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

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
        await getQuotesForSymbols(['XAUUSD', 'DXY', 'EURUSD', 'BTCUSD', 'US10Y']).catch(() => {});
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

      const aiRes = await runSuryaAiChat({
        message: String(message),
        history: thread.messages.map((m) => ({ role: m.role, content: m.content })),
        imageBase64,
        imageMimeType,
        quotes,
        recentNews: getNewsSnapshot().items,
        upcomingEvents: calData.events,
        useSearch: Boolean(useSearch),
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

  // Guarantee /api/* NEVER falls through to SPA HTML (prevents Unexpected token '<')
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });
  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(err?.status || 500).json({ error: err?.message || 'Internal API error' });
  });

  return app;
}
