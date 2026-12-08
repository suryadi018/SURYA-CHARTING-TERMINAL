import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { DEFAULT_CHART_APPEARANCE } from '../lib/chartUtils';
import { googleSignIn, initAuth, logoutGoogle } from '../lib/firebaseAuth';
import { safeParseJson } from '../lib/safeJson';
import type {
  AppNotification,
  ChartAppearance,
  ChartPaneState,
  DrawingObject,
  EconomicEvent,
  LayoutGrid,
  MacroNewsItem,
  MarketQuote,
  NavSection,
  PortfolioPosition,
  SavedChartLayout,
  SubscriptionTier,
  TerminalAlert,
  UserProfile,
  Watchlist,
} from '../types/terminal';

interface TierLimits {
  maxIndicators: number;
  maxWatchlists: number;
  maxAlerts: number;
  maxAiPerDay: number;
  allowMultiLayout: boolean;
  allowAdvancedMacro: boolean;
  historicalBars: number;
}

interface NotificationSettings {
  browserEnabled: boolean;
  emailEnabled: boolean;
  emailAddress: string;
  telegramEnabled: boolean;
  telegramChatId: string;
}

interface TerminalContextValue {
  nav: NavSection;
  setNav: (s: NavSection) => void;
  activeSymbol: string;
  openSymbolInChart: (symbol: string) => void;
  setActiveSymbol: (symbol: string) => void;

  // Auth & Tier (Google-only)
  user: UserProfile | null;
  limits: TierLimits;
  isGuest: boolean;
  authToken: string | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: {
    name?: string;
    tier?: SubscriptionTier;
    timezone?: string;
    notificationSettings?: Partial<NotificationSettings>;
  }) => Promise<void>;
  notificationSettings: NotificationSettings;

  // Market Data
  quotes: Record<string, MarketQuote>;
  quotesLoading: boolean;
  wsConnected: boolean;
  lastMarketSync: string;
  refreshMarketQuotes: () => Promise<void>;

  // Workspace
  watchlists: Watchlist[];
  saveWatchlists: (next: Watchlist[]) => Promise<void>;
  layouts: SavedChartLayout[];
  activeLayout: SavedChartLayout;
  setActiveLayout: (layout: SavedChartLayout) => void;
  saveLayouts: (next: SavedChartLayout[]) => Promise<void>;
  chartAppearance: ChartAppearance;
  saveChartAppearance: (next: ChartAppearance) => Promise<void>;
  drawings: DrawingObject[];
  saveDrawings: (next: DrawingObject[]) => Promise<void>;
  positions: PortfolioPosition[];
  savePositions: (next: PortfolioPosition[]) => Promise<void>;
  alerts: TerminalAlert[];
  saveAlerts: (next: TerminalAlert[]) => Promise<void>;
  notifications: AppNotification[];
  pushNotification: (n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => void;
  markAllNotificationsRead: () => void;

  // News & Calendar
  news: MacroNewsItem[];
  newsLoading: boolean;
  newsLastUpdated: string;
  newsFeedStatus: { source: string; ok: boolean; error?: string }[];
  refreshNews: (force?: boolean) => Promise<void>;
  translateNewsBatch: () => Promise<void>;
  analyzeNewsItem: (id: string) => Promise<MacroNewsItem>;

  calendarEvents: EconomicEvent[];
  calendarLoading: boolean;
  calendarLastUpdated: string;
  calendarSourceStatus: { source: string; ok: boolean; error: string };
  refreshCalendar: (force?: boolean) => Promise<void>;
  interpretCalendarEvent: (id: string) => Promise<EconomicEvent>;

  timezone: string;
  setTimezone: (tz: string) => void;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  errorBanner: string | null;
  clearErrorBanner: () => void;
}

const DEFAULT_LIMITS: TierLimits = {
  maxIndicators: 999,
  maxWatchlists: 50,
  maxAlerts: 500,
  maxAiPerDay: 1000,
  allowMultiLayout: true,
  allowAdvancedMacro: true,
  historicalBars: 1000,
};

const DEFAULT_PANE: ChartPaneState = {
  paneId: 'pane_1',
  symbol: 'XAUUSD',
  timeframe: '1h',
  chartType: 'candlestick',
  indicators: [],
};

const DEFAULT_LAYOUT: SavedChartLayout = {
  id: 'layout_default',
  name: 'Institutional Primary',
  grid: '1x1',
  panes: [DEFAULT_PANE],
  updatedAt: new Date().toISOString(),
};

const TerminalContext = createContext<TerminalContextValue | null>(null);

export function TerminalProvider({ children }: { children: React.ReactNode }) {
  const [nav, setNav] = useState<NavSection>('overview');
  const [activeSymbol, setActiveSymbol] = useState<string>('XAUUSD');

  const [authToken, setAuthToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = authToken;

  const [user, setUser] = useState<UserProfile | null>(null);
  const [limits, setLimits] = useState<TierLimits>(DEFAULT_LIMITS);
  const [isGuest, setIsGuest] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
    browserEnabled: true,
    emailEnabled: false,
    emailAddress: '',
    telegramEnabled: false,
    telegramChatId: '',
  });

  const [quotes, setQuotes] = useState<Record<string, MarketQuote>>({});
  const [quotesLoading, setQuotesLoading] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastMarketSync, setLastMarketSync] = useState('');

  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [layouts, setLayouts] = useState<SavedChartLayout[]>([DEFAULT_LAYOUT]);
  const [activeLayout, setActiveLayout] = useState<SavedChartLayout>(DEFAULT_LAYOUT);
  const [chartAppearance, setChartAppearance] = useState<ChartAppearance>(DEFAULT_CHART_APPEARANCE);
  const [drawings, setDrawings] = useState<DrawingObject[]>([]);
  const [positions, setPositions] = useState<PortfolioPosition[]>([]);
  const [alerts, setAlerts] = useState<TerminalAlert[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [news, setNews] = useState<MacroNewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsLastUpdated, setNewsLastUpdated] = useState('');
  const [newsFeedStatus, setNewsFeedStatus] = useState<{ source: string; ok: boolean; error?: string }[]>([]);

  const [calendarEvents, setCalendarEvents] = useState<EconomicEvent[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarLastUpdated, setCalendarLastUpdated] = useState('');
  const [calendarSourceStatus, setCalendarSourceStatus] = useState({ source: 'Forex Factory Feed', ok: true, error: '' });

  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const apiFetch = useCallback(async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (tokenRef.current) {
      headers.set('Authorization', `Bearer ${tokenRef.current}`);
    }
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(url, { cache: 'no-store', ...init, headers });
  }, []);

  const loadWorkspaceAndAuth = useCallback(async () => {
    try {
      const [meRes, wsRes] = await Promise.all([apiFetch('/api/auth/me'), apiFetch('/api/workspace')]);
      if (meRes.ok) {
        const meData = await safeParseJson(meRes);
        setUser(meData.user);
        setLimits(meData.limits);
        setIsGuest(Boolean(meData.isGuest));
        if (meData.user?.timezone) setTimezone(meData.user.timezone);
        if (meData.notificationSettings) setNotificationSettings(meData.notificationSettings);
      }
      if (wsRes.ok) {
        const wsData = await safeParseJson(wsRes);
        setWatchlists(wsData.watchlists || []);
        const loadedLayouts = wsData.layouts?.length ? wsData.layouts : [DEFAULT_LAYOUT];
        setLayouts(loadedLayouts);
        setActiveLayout(loadedLayouts[0]);
        if (wsData.chartAppearance) {
          setChartAppearance(wsData.chartAppearance);
        }
        setDrawings(wsData.drawings || []);
        setPositions(wsData.positions || []);
        setAlerts(wsData.alerts || []);
        setNotifications(wsData.notifications || []);
      }
    } catch (err) {
      console.error('[Workspace] Load failed:', err);
    }
  }, [apiFetch]);

  const refreshMarketQuotes = useCallback(async () => {
    try {
      const res = await apiFetch('/api/market/quotes');
      const data = await safeParseJson(res);
      if (!res.ok) throw new Error(data.error || 'Failed to load market quotes');
      const map: Record<string, MarketQuote> = {};
      for (const q of data.quotes || []) {
        map[q.symbol] = q;
      }
      setQuotes((prev) => ({ ...prev, ...map }));
      setLastMarketSync(data.serverTime || new Date().toISOString());
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Market feed error');
    } finally {
      setQuotesLoading(false);
    }
  }, [apiFetch]);

  const refreshNews = useCallback(
    async (force = false, silent = false) => {
      if (!silent) setNewsLoading(true);
      try {
        const res = await apiFetch(`/api/news${force ? '?refresh=1' : ''}`);
        const data = await safeParseJson(res);
        if (!res.ok) throw new Error(data.error || 'Failed to fetch macro news');
        setNews(data.items || []);
        setNewsLastUpdated(data.lastUpdated || '');
        setNewsFeedStatus(data.feedStatus || []);
      } catch (err) {
        if (!silent) {
          setErrorBanner(err instanceof Error ? err.message : 'Macro Radar feed error');
        }
      } finally {
        if (!silent) setNewsLoading(false);
      }
    },
    [apiFetch]
  );

  const translateNewsBatch = useCallback(async () => {
    const res = await apiFetch('/api/news/translate-batch', { method: 'POST' });
    const data = await safeParseJson(res);
    if (!res.ok) throw new Error(data.error || 'Terjemahan berita gagal');
    setNews(data.items || []);
  }, [apiFetch]);

  const analyzeNewsItem = useCallback(
    async (id: string): Promise<MacroNewsItem> => {
      const res = await apiFetch('/api/news/analyze', {
        method: 'POST',
        body: JSON.stringify({ id }),
      });
      const data = await safeParseJson(res);
      if (!res.ok) throw new Error(data.error || 'Analisis dampak AI gagal');
      setNews((prev) => prev.map((n) => (n.id === id ? data.item : n)));
      return data.item;
    },
    [apiFetch]
  );

  const refreshCalendar = useCallback(
    async (force = false) => {
      setCalendarLoading(true);
      try {
        const res = await apiFetch(`/api/calendar${force ? '?refresh=1' : ''}`);
        const data = await safeParseJson(res);
        if (!res.ok) throw new Error(data.error || 'Failed to fetch economic calendar');
        setCalendarEvents(data.events || []);
        setCalendarLastUpdated(data.lastUpdated || '');
        setCalendarSourceStatus(data.sourceStatus || { source: 'Forex Factory Feed', ok: true, error: '' });
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Economic calendar feed error');
      } finally {
        setCalendarLoading(false);
      }
    },
    [apiFetch]
  );

  const interpretCalendarEvent = useCallback(
    async (id: string): Promise<EconomicEvent> => {
      const res = await apiFetch('/api/calendar/interpret', {
        method: 'POST',
        body: JSON.stringify({ id }),
      });
      const data = await safeParseJson(res);
      if (!res.ok) throw new Error(data.error || 'Interpretasi kalender AI gagal');
      setCalendarEvents((prev) => prev.map((e) => (e.id === id ? data.event : e)));
      return data.event;
    },
    [apiFetch]
  );

  // Initial load + Firebase Google Auth listener + 1s Quotes & 2s News fallback poll
  useEffect(() => {
    loadWorkspaceAndAuth();
    refreshMarketQuotes();
    refreshNews(false, false);
    refreshCalendar(false);

    const unsubscribeAuth = initAuth(
      (_fbUser, token) => {
        tokenRef.current = token;
        setAuthToken(token);
        loadWorkspaceAndAuth();
      },
      () => {
        tokenRef.current = null;
        setAuthToken(null);
      }
    );

    const quotePoll = setInterval(refreshMarketQuotes, 1000);
    const newsPoll = setInterval(() => refreshNews(false, true), 1000);
    return () => {
      unsubscribeAuth();
      clearInterval(quotePoll);
      clearInterval(newsPoll);
    };
  }, [loadWorkspaceAndAuth, refreshMarketQuotes, refreshNews, refreshCalendar]);

  // Real-time 1-second WebSocket subscription (Quotes + News)
  const alertsRef = useRef<TerminalAlert[]>(alerts);
  alertsRef.current = alerts;
  const notifSettingsRef = useRef(notificationSettings);
  notifSettingsRef.current = notificationSettings;

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    let wasEverConnected = false;
    let failedAttempts = 0;

    const processQuoteAlerts = (q: MarketQuote) => {
      const matching = alertsRef.current.filter(
        (a) =>
          a.active &&
          !a.triggered &&
          a.type === 'PRICE' &&
          a.symbol === q.symbol &&
          typeof a.targetValue === 'number' &&
          ((a.condition === 'ABOVE' && q.price >= a.targetValue) ||
            (a.condition === 'BELOW' && q.price <= a.targetValue))
      );
      if (matching.length > 0) {
        const updatedAlerts = alertsRef.current.map((a) =>
          matching.some((m) => m.id === a.id)
            ? { ...a, triggered: true, active: false, triggeredAt: new Date().toISOString() }
            : a
        );
        setAlerts(updatedAlerts);
        const newNotifs: AppNotification[] = matching.map((m) => ({
          id: `notif_${Date.now()}_${m.id}`,
          title: `Price Alert Triggered: ${m.symbol}`,
          body: `${m.symbol} reached ${q.price} (${m.condition} ${m.targetValue})`,
          severity: 'warning',
          createdAt: new Date().toISOString(),
          read: false,
        }));
        setNotifications((prev) => [...newNotifs, ...prev].slice(0, 100));
        if (
          notifSettingsRef.current.browserEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          for (const n of newNotifs) {
            new Notification(n.title, { body: n.body });
          }
        }
      }
    };

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${protocol}//${window.location.host}/ws/market`);
      ws.onopen = () => {
        wasEverConnected = true;
        failedAttempts = 0;
        setWsConnected(true);
      };
      ws.onclose = () => {
        setWsConnected(false);
        failedAttempts += 1;
        // On serverless hosts like Vercel, WS upgrades aren't supported; back off cleanly while 1s HTTP polling stays live
        if (!disposed && (wasEverConnected || failedAttempts < 2)) {
          reconnectTimer = setTimeout(connect, wasEverConnected ? 3000 : 8000);
        }
      };
      ws.onerror = () => setWsConnected(false);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'snapshot' && Array.isArray(msg.data)) {
            const map: Record<string, MarketQuote> = {};
            for (const q of msg.data) map[q.symbol] = q;
            setQuotes((prev) => ({ ...prev, ...map }));
            setQuotesLoading(false);
          } else if (msg.type === 'news' && msg.data?.items) {
            setNews(msg.data.items);
            if (msg.data.lastUpdated) setNewsLastUpdated(msg.data.lastUpdated);
            if (msg.data.feedStatus) setNewsFeedStatus(msg.data.feedStatus);
            setNewsLoading(false);
          } else if (msg.type === 'pulse_1s') {
            if (Array.isArray(msg.quotes) && msg.quotes.length > 0) {
              const map: Record<string, MarketQuote> = {};
              for (const q of msg.quotes) {
                map[q.symbol] = q;
                processQuoteAlerts(q);
              }
              setQuotes((prev) => ({ ...prev, ...map }));
              setQuotesLoading(false);
            }
            if (msg.serverTime) setLastMarketSync(msg.serverTime);
            if (msg.news?.items?.length) {
              setNews(msg.news.items);
              if (msg.news.lastUpdated) setNewsLastUpdated(msg.news.lastUpdated);
              if (msg.news.feedStatus) setNewsFeedStatus(msg.news.feedStatus);
              setNewsLoading(false);
            }
          } else if (msg.type === 'quote' && msg.data?.symbol) {
            const q: MarketQuote = msg.data;
            setQuotes((prev) => ({ ...prev, [q.symbol]: q }));
            setLastMarketSync(q.lastUpdated);
            processQuoteAlerts(q);
          }
        } catch {
          // Ignore malformed WS message
        }
      };
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const { token } = await googleSignIn();
    tokenRef.current = token;
    setAuthToken(token);
    setIsGuest(false);
    await loadWorkspaceAndAuth();
  }, [loadWorkspaceAndAuth]);

  const logout = useCallback(async () => {
    await logoutGoogle().catch(() => {});
    tokenRef.current = null;
    setAuthToken(null);
    setIsGuest(true);
    await loadWorkspaceAndAuth();
  }, [loadWorkspaceAndAuth]);

  const updateProfile = useCallback(
    async (patch: {
      name?: string;
      tier?: SubscriptionTier;
      timezone?: string;
      notificationSettings?: Partial<NotificationSettings>;
    }) => {
      const res = await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const data = await safeParseJson(res);
      if (!res.ok) throw new Error(data.error || 'Update failed');
      setUser(data.user);
      setLimits(data.limits);
      if (data.user?.timezone) setTimezone(data.user.timezone);
      if (data.notificationSettings) setNotificationSettings(data.notificationSettings);
    },
    [apiFetch]
  );

  const saveWatchlists = useCallback(
    async (next: Watchlist[]) => {
      setWatchlists(next);
      const res = await apiFetch('/api/workspace/watchlists', {
        method: 'PUT',
        body: JSON.stringify({ watchlists: next }),
      });
      const data = await safeParseJson(res);
      if (!res.ok) {
        setErrorBanner(data.error || 'Failed to save watchlists');
        throw new Error(data.error);
      }
    },
    [apiFetch]
  );

  const saveLayouts = useCallback(
    async (next: SavedChartLayout[]) => {
      setLayouts(next);
      const res = await apiFetch('/api/workspace/layouts', {
        method: 'PUT',
        body: JSON.stringify({ layouts: next }),
      });
      const data = await safeParseJson(res);
      if (!res.ok) {
        setErrorBanner(data.error || 'Failed to save layouts');
        throw new Error(data.error);
      }
    },
    [apiFetch]
  );

  const saveChartAppearance = useCallback(
    async (next: ChartAppearance) => {
      setChartAppearance(next);
      await apiFetch('/api/workspace/appearance', {
        method: 'PUT',
        body: JSON.stringify({ chartAppearance: next }),
      }).catch(() => {});
    },
    [apiFetch]
  );

  const saveDrawings = useCallback(
    async (next: DrawingObject[]) => {
      setDrawings(next);
      await apiFetch('/api/workspace/drawings', {
        method: 'PUT',
        body: JSON.stringify({ drawings: next }),
      });
    },
    [apiFetch]
  );

  const savePositions = useCallback(
    async (next: PortfolioPosition[]) => {
      setPositions(next);
      await apiFetch('/api/workspace/positions', {
        method: 'PUT',
        body: JSON.stringify({ positions: next }),
      });
    },
    [apiFetch]
  );

  const saveAlerts = useCallback(
    async (next: TerminalAlert[]) => {
      setAlerts(next);
      const res = await apiFetch('/api/workspace/alerts', {
        method: 'PUT',
        body: JSON.stringify({ alerts: next }),
      });
      const data = await safeParseJson(res);
      if (!res.ok) {
        setErrorBanner(data.error || 'Failed to save alerts');
        throw new Error(data.error);
      }
    },
    [apiFetch]
  );

  const pushNotification = useCallback(
    (n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => {
      const item: AppNotification = {
        ...n,
        id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => {
        const next = [item, ...prev].slice(0, 100);
        apiFetch('/api/workspace/alerts', {
          method: 'PUT',
          body: JSON.stringify({ notifications: next }),
        }).catch(() => {});
        return next;
      });
    },
    [apiFetch]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      apiFetch('/api/workspace/alerts', {
        method: 'PUT',
        body: JSON.stringify({ notifications: next }),
      }).catch(() => {});
      return next;
    });
  }, [apiFetch]);

  const openSymbolInChart = useCallback((symbol: string) => {
    setActiveSymbol(symbol);
    setActiveLayout((prev) => ({
      ...prev,
      panes: prev.panes.map((p, idx) => (idx === 0 ? { ...p, symbol } : p)),
    }));
    setNav('chart');
  }, []);

  return (
    <TerminalContext.Provider
      value={{
        nav,
        setNav,
        activeSymbol,
        openSymbolInChart,
        setActiveSymbol,
        user,
        limits,
        isGuest,
        authToken,
        authModalOpen,
        setAuthModalOpen,
        signInWithGoogle,
        logout,
        updateProfile,
        notificationSettings,
        quotes,
        quotesLoading,
        wsConnected,
        lastMarketSync,
        refreshMarketQuotes,
        watchlists,
        saveWatchlists,
        layouts,
        activeLayout,
        setActiveLayout,
        saveLayouts,
        chartAppearance,
        saveChartAppearance,
        drawings,
        saveDrawings,
        positions,
        savePositions,
        alerts,
        saveAlerts,
        notifications,
        pushNotification,
        markAllNotificationsRead,
        news,
        newsLoading,
        newsLastUpdated,
        newsFeedStatus,
        refreshNews,
        translateNewsBatch,
        analyzeNewsItem,
        calendarEvents,
        calendarLoading,
        calendarLastUpdated,
        calendarSourceStatus,
        refreshCalendar,
        interpretCalendarEvent,
        timezone,
        setTimezone,
        apiFetch,
        errorBanner,
        clearErrorBanner: () => setErrorBanner(null),
      }}
    >
      {children}
    </TerminalContext.Provider>
  );
}

export function useTerminal() {
  const ctx = useContext(TerminalContext);
  if (!ctx) throw new Error('useTerminal must be used inside TerminalProvider');
  return ctx;
}

export function buildPanesForGrid(grid: LayoutGrid, currentPanes: ChartPaneState[]): ChartPaneState[] {
  const count = grid === '1x1' ? 1 : grid === '2x2' ? 4 : 2;
  const defaults = ['XAUUSD', 'DXY', 'EURUSD', 'BTCUSD'];
  const next: ChartPaneState[] = [];
  for (let i = 0; i < count; i++) {
    if (currentPanes[i]) {
      next.push(currentPanes[i]);
    } else {
      next.push({
        paneId: `pane_${i + 1}`,
        symbol: defaults[i] || 'XAUUSD',
        timeframe: i === 0 ? '1h' : i === 1 ? '4h' : '15m',
        chartType: 'candlestick',
        indicators: [],
      });
    }
  }
  return next;
}
