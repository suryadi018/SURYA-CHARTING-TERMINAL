import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Unsubscribe } from 'firebase/firestore';
import { calculatePositionPnL, evaluatePositionSlTpTrigger } from '../lib/analytics';
import { DEFAULT_CHART_APPEARANCE } from '../lib/chartUtils';
import { DEFAULT_FAVORITE_TOOLS, getToolDisplayName } from '../lib/drawingUtils';
import {
  detectDeviceLabel,
  diffDrawingsForCloud,
  sanitizeMt5BridgeForCloud,
} from '../lib/cloudSyncUtils';
import { getAccessToken, googleSignIn, initAuth, logoutGoogle } from '../lib/firebaseAuth';
import {
  bootstrapCloudWorkspace,
  deleteActivityEntryFromCloud,
  logActivityToCloud,
  resetCloudSyncTrackers,
  subscribeUserCloudWorkspace,
  syncChatThreadToCloud,
  syncDrawingsDiffToCloud,
  syncMt5OrderToCloud,
  syncPositionsDiffToCloud,
  syncWorkspacePatchToCloud,
  type CloudWorkspaceSnapshot,
} from '../lib/firebaseSync';
import { safeParseJson } from '../lib/safeJson';
import { generateOrderRequestId } from '../lib/executionMetrics';
import { formatMt5BrokerError } from '../lib/mt5Messages';
import type {
  AppNotification,
  ChartAppearance,
  ChartPaneState,
  ChatThread,
  CloudSyncStatus,
  DrawingObject,
  DrawingToolbarPrefs,
  EconomicEvent,
  LayoutGrid,
  MacroNewsItem,
  MarketQuote,
  Mt5AccountTelemetry,
  Mt5BridgeConfig,
  Mt5CloudVerifier,
  Mt5OrderAction,
  Mt5OrderCommand,
  NavSection,
  PortfolioPosition,
  SavedChartLayout,
  SubscriptionTier,
  TerminalActivityEntry,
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

  // Auth & Tier (Google-only) & Cloud Sync
  user: UserProfile | null;
  firebaseUid: string | null;
  authReady: boolean;
  cloudSyncStatus: CloudSyncStatus;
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
  drawingPrefs: DrawingToolbarPrefs;
  saveDrawingPrefs: (patch: Partial<DrawingToolbarPrefs>) => Promise<void>;
  drawings: DrawingObject[];
  saveDrawings: (next: DrawingObject[]) => Promise<void>;
  positions: PortfolioPosition[];
  savePositions: (
    next: PortfolioPosition[],
    meta?: { clientClickedAt?: string; requestId?: string }
  ) => Promise<void>;
  chatThreads: ChatThread[];
  saveChatThread: (thread: ChatThread) => Promise<void>;
  setChatThreadsState: React.Dispatch<React.SetStateAction<ChatThread[]>>;
  activityHistory: TerminalActivityEntry[];
  logActivity: (entry: Omit<TerminalActivityEntry, 'id' | 'createdAt' | 'deviceLabel'>) => void;
  deleteActivityEntry: (id: string) => Promise<void>;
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

  // MT5 Auto-Sync Bridge
  mt5Config: Mt5BridgeConfig;
  mt5Telemetry: Mt5AccountTelemetry;
  mt5Orders: Mt5OrderCommand[];
  refreshMt5Status: (options?: { force?: boolean }) => Promise<{
    ok: boolean;
    connected: boolean;
    pendingCount: number;
    hasKey: boolean;
    enabled: boolean;
    error?: string;
    refreshedAt: string;
  }>;
  saveMt5Config: (payload: {
    enabled: boolean;
    mt5Login: string;
    mt5Key?: string;
    symbolSuffix?: string;
    magicNumber?: number;
    slippagePoints?: number;
    executionMode?: 'BRIDGE_EA' | 'METAAPI_CLOUD';
    metaApiAccountId?: string;
  }) => Promise<Mt5BridgeConfig>;
  disconnectMt5: () => Promise<void>;
  dispatchMt5Order: (payload: {
    positionId: string;
    action: Mt5OrderAction;
    symbol: string;
    side: 'LONG' | 'SHORT';
    lotSize: number;
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
    mt5Ticket?: number;
    requestId?: string;
    clientClickedAt?: string;
  }) => Promise<Mt5OrderCommand | null>;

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

const loadInitialDrawingPrefs = (): DrawingToolbarPrefs => {
  let favoriteTools = DEFAULT_FAVORITE_TOOLS;
  try {
    const raw = localStorage.getItem('sbt_fav_tools');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) favoriteTools = parsed;
    }
  } catch {
    // ignore storage read failure
  }
  return {
    favoriteTools,
    magnetMode: 'off',
    stayInDrawingMode: false,
    drawingsLocked: false,
    drawingsHidden: false,
    showFavoritesBar: true,
  };
};

const DEFAULT_MT5_CONFIG: Mt5BridgeConfig = {
  enabled: false,
  mt5Login: '',
  hasKey: false,
  symbolSuffix: '',
  magicNumber: 202605,
  slippagePoints: 30,
  executionMode: 'BRIDGE_EA',
};

const DEFAULT_MT5_TELEMETRY: Mt5AccountTelemetry = {
  connected: false,
  lastHeartbeatAt: null,
};

function mergeMt5TelemetrySafe(
  prev: Mt5AccountTelemetry,
  incoming: Mt5AccountTelemetry
): Mt5AccountTelemetry {
  const prevMs = prev.lastHeartbeatAt ? Date.parse(prev.lastHeartbeatAt) : 0;
  const incMs = incoming.lastHeartbeatAt ? Date.parse(incoming.lastHeartbeatAt) : 0;
  if (prevMs > 0 && incMs === 0) {
    return {
      ...prev,
      connected: Date.now() - prevMs <= 45_000,
      metaApiConfigured: incoming.metaApiConfigured ?? prev.metaApiConfigured,
    };
  }
  if (prevMs > incMs) {
    return {
      ...prev,
      connected: Date.now() - prevMs <= 45_000,
      metaApiConfigured: incoming.metaApiConfigured ?? prev.metaApiConfigured,
    };
  }
  return JSON.stringify(prev) === JSON.stringify(incoming) ? prev : incoming;
}

const TerminalContext = createContext<TerminalContextValue | null>(null);

export function TerminalProvider({ children }: { children: React.ReactNode }) {
  const [nav, setNav] = useState<NavSection>('overview');
  const [activeSymbol, setActiveSymbol] = useState<string>('XAUUSD');

  const [authToken, setAuthToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = authToken;

  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const firebaseUidRef = useRef<string | null>(null);
  firebaseUidRef.current = firebaseUid;
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>({
    status: 'guest',
    lastSyncedAt: null,
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const userRef = useRef<UserProfile | null>(null);
  userRef.current = user;
  const [limits, setLimits] = useState<TierLimits>(DEFAULT_LIMITS);
  const [isGuest, setIsGuest] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const timezoneRef = useRef('Asia/Jakarta');
  timezoneRef.current = timezone;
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
  const [drawingPrefs, setDrawingPrefs] = useState<DrawingToolbarPrefs>(loadInitialDrawingPrefs);
  const [drawings, setDrawings] = useState<DrawingObject[]>([]);
  const [positions, setPositions] = useState<PortfolioPosition[]>([]);
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [activityHistory, setActivityHistory] = useState<TerminalActivityEntry[]>([]);
  const [alerts, setAlerts] = useState<TerminalAlert[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [mt5Config, setMt5Config] = useState<Mt5BridgeConfig>(DEFAULT_MT5_CONFIG);
  const [mt5Telemetry, setMt5Telemetry] = useState<Mt5AccountTelemetry>(DEFAULT_MT5_TELEMETRY);
  const [mt5Orders, setMt5Orders] = useState<Mt5OrderCommand[]>([]);

  const watchlistsRef = useRef(watchlists);
  watchlistsRef.current = watchlists;
  const layoutsRef = useRef(layouts);
  layoutsRef.current = layouts;
  const appearanceRef = useRef(chartAppearance);
  appearanceRef.current = chartAppearance;
  const drawingPrefsRef = useRef(drawingPrefs);
  drawingPrefsRef.current = drawingPrefs;
  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;
  const positionsRef = useRef(positions);
  positionsRef.current = positions;
  const chatThreadsRef = useRef(chatThreads);
  chatThreadsRef.current = chatThreads;
  const alertsRef = useRef(alerts);
  alertsRef.current = alerts;
  const notificationsRef = useRef(notifications);
  notificationsRef.current = notifications;
  const activeSymbolRef = useRef(activeSymbol);
  activeSymbolRef.current = activeSymbol;
  const notifSettingsRef = useRef(notificationSettings);
  notifSettingsRef.current = notificationSettings;
  const mt5ConfigRef = useRef(mt5Config);
  mt5ConfigRef.current = mt5Config;
  const mt5OrdersRef = useRef(mt5Orders);
  mt5OrdersRef.current = mt5Orders;
  const mt5CloudVerifierRef = useRef<Mt5CloudVerifier | null>(null);

  const lastSyncedDrawingsRef = useRef<DrawingObject[]>([]);
  const drawingSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const layoutSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cloudUnsubRef = useRef<Unsubscribe | null>(null);
  const bootstrappedUidRef = useRef<string | null>(null);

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
    let bearer = tokenRef.current;
    if (firebaseUidRef.current) {
      const fresh = await getAccessToken().catch(() => bearer);
      if (fresh) {
        bearer = fresh;
        tokenRef.current = fresh;
      }
    }
    if (bearer) {
      headers.set('Authorization', `Bearer ${bearer}`);
    }
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(url, { cache: 'no-store', ...init, headers });
  }, []);

  const buildCloudSnapshot = useCallback((): CloudWorkspaceSnapshot => {
    const u = userRef.current;
    return {
      profile: {
        email: u?.email || '',
        name: u?.name || 'Trader',
        avatarUrl: u?.avatarUrl,
        tier: u?.tier || 'PRO',
        timezone: timezoneRef.current || 'Asia/Jakarta',
      },
      activeSymbol: activeSymbolRef.current || 'XAUUSD',
      drawingPrefs: drawingPrefsRef.current,
      chartAppearance: appearanceRef.current,
      notificationSettings: notifSettingsRef.current,
      layouts: layoutsRef.current,
      watchlists: watchlistsRef.current,
      alerts: alertsRef.current,
      notifications: notificationsRef.current,
      mt5Bridge: mt5ConfigRef.current.mt5Login
        ? sanitizeMt5BridgeForCloud(mt5ConfigRef.current, mt5CloudVerifierRef.current || undefined)
        : undefined,
    };
  }, []);

  const loadWorkspaceAndAuth = useCallback(async () => {
    try {
      // Never overwrite active authenticated Firestore cloud data with ephemeral server /tmp guest workspace
      if (firebaseUidRef.current) return;
      const [meRes, wsRes] = await Promise.all([apiFetch('/api/auth/me'), apiFetch('/api/workspace')]);
      if (firebaseUidRef.current) return;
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

  const quotesInFlightRef = useRef(false);
  const newsInFlightRef = useRef(false);

  const refreshMarketQuotes = useCallback(async () => {
    if (quotesInFlightRef.current) return;
    quotesInFlightRef.current = true;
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
      quotesInFlightRef.current = false;
      setQuotesLoading(false);
    }
  }, [apiFetch]);

  const refreshNews = useCallback(
    async (force = false, silent = false) => {
      if (!force && newsInFlightRef.current) return;
      newsInFlightRef.current = true;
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
        newsInFlightRef.current = false;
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

  const applyCloudWorkspace = useCallback((ws: CloudWorkspaceSnapshot, uid: string) => {
    setUser((prev) => ({
      id: uid,
      email: ws.profile.email || prev?.email || '',
      name: ws.profile.name || prev?.name || 'Trader',
      avatarUrl: ws.profile.avatarUrl ?? prev?.avatarUrl,
      tier: ws.profile.tier,
      timezone: ws.profile.timezone,
      provider: 'google',
      createdAt: prev?.createdAt || new Date().toISOString(),
    }));
    setLimits(
      ws.profile.tier === 'FREE'
        ? { maxIndicators: 3, maxWatchlists: 1, maxAlerts: 3, maxAiPerDay: 15, allowMultiLayout: false, allowAdvancedMacro: false, historicalBars: 180 }
        : ws.profile.tier === 'PRO'
        ? { maxIndicators: 99, maxWatchlists: 10, maxAlerts: 50, maxAiPerDay: 150, allowMultiLayout: true, allowAdvancedMacro: true, historicalBars: 500 }
        : DEFAULT_LIMITS
    );
    setTimezone(ws.profile.timezone || 'Asia/Jakarta');
    setActiveSymbol(ws.activeSymbol || 'XAUUSD');
    setDrawingPrefs(ws.drawingPrefs);
    try {
      localStorage.setItem('sbt_fav_tools', JSON.stringify(ws.drawingPrefs.favoriteTools));
    } catch {
      // ignore storage failure
    }
    setChartAppearance(ws.chartAppearance);
    setNotificationSettings(ws.notificationSettings);
    if (ws.layouts.length > 0) {
      setLayouts(ws.layouts);
      setActiveLayout((curr) => ws.layouts.find((l) => l.id === curr.id) || ws.layouts[0]);
    }
    setWatchlists(ws.watchlists);
    setAlerts(ws.alerts);
    setNotifications(ws.notifications);
    if (ws.mt5Bridge) {
      const cloudKeyHash = ws.mt5Bridge.keyHash;
      const cloudKeySalt = ws.mt5Bridge.keySalt;
      const cloudKeyHint = ws.mt5Bridge.keyHint;
      if (cloudKeyHash && cloudKeySalt) {
        mt5CloudVerifierRef.current = {
          keyHash: cloudKeyHash,
          keySalt: cloudKeySalt,
          keyHint: cloudKeyHint,
        };
      }
      const prevCfg = mt5ConfigRef.current;
      const nextHasKey = Boolean(cloudKeyHash && cloudKeySalt) || prevCfg.hasKey;
      const nextCfg: Mt5BridgeConfig = {
        ...prevCfg,
        enabled: Boolean(ws.mt5Bridge?.enabled),
        mt5Login: ws.mt5Bridge?.mt5Login || prevCfg.mt5Login,
        hasKey: nextHasKey,
        keyHint: cloudKeyHint || prevCfg.keyHint,
        symbolSuffix: ws.mt5Bridge?.symbolSuffix ?? prevCfg.symbolSuffix,
        magicNumber: ws.mt5Bridge?.magicNumber ?? prevCfg.magicNumber,
        slippagePoints: ws.mt5Bridge?.slippagePoints ?? prevCfg.slippagePoints,
        executionMode: ws.mt5Bridge?.executionMode || prevCfg.executionMode,
        metaApiAccountId: ws.mt5Bridge?.metaApiAccountId ?? prevCfg.metaApiAccountId,
      };
      if (JSON.stringify(prevCfg) !== JSON.stringify(nextCfg)) {
        mt5ConfigRef.current = nextCfg;
        setMt5Config(nextCfg);
      }
    }
  }, []);

  // Initial load + Firebase Google Auth listener + Firestore live sync + 1s Quotes & News poll
  useEffect(() => {
    loadWorkspaceAndAuth();
    refreshMarketQuotes();
    refreshNews(false, false);
    refreshCalendar(false);

    const unsubscribeAuth = initAuth(
      async (fbUser, token) => {
        tokenRef.current = token;
        setAuthToken(token);
        setFirebaseUid(fbUser.uid);
        firebaseUidRef.current = fbUser.uid;
        setIsGuest(false);
        setAuthReady(true);

        setUser((prev) => ({
          id: fbUser.uid,
          email: fbUser.email || prev?.email || '',
          name: fbUser.displayName || fbUser.email?.split('@')[0] || prev?.name || 'Trader',
          avatarUrl: fbUser.photoURL || prev?.avatarUrl,
          tier: prev?.tier || 'PRO',
          timezone: timezoneRef.current || 'Asia/Jakarta',
          provider: 'google',
          createdAt: prev?.createdAt || new Date().toISOString(),
        }));

        if (bootstrappedUidRef.current === fbUser.uid) return;
        bootstrappedUidRef.current = fbUser.uid;
        cloudUnsubRef.current?.();
        cloudUnsubRef.current = null;
        setCloudSyncStatus({ status: 'syncing', lastSyncedAt: null });

        try {
          const snapshot = buildCloudSnapshot();
          snapshot.profile.email = fbUser.email || snapshot.profile.email;
          snapshot.profile.name = fbUser.displayName || snapshot.profile.name;
          if (fbUser.photoURL) snapshot.profile.avatarUrl = fbUser.photoURL;

          const boot = await bootstrapCloudWorkspace(
            fbUser.uid,
            snapshot,
            drawingsRef.current,
            positionsRef.current,
            chatThreadsRef.current
          );

          if (bootstrappedUidRef.current !== fbUser.uid) return;
          applyCloudWorkspace(boot.workspace, fbUser.uid);
          lastSyncedDrawingsRef.current = boot.drawings;
          drawingsRef.current = boot.drawings;
          positionsRef.current = boot.positions;
          setDrawings(boot.drawings);
          setPositions(boot.positions);
          setChatThreads(boot.chatThreads);
          setActivityHistory(boot.activityHistory);
          if (boot.mt5Orders.length > 0) {
            setMt5Orders(boot.mt5Orders);
          }
          setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });

          // Also refresh MT5 server key status + live telemetry, auto-restoring from Google Cloud verifier when needed
          apiFetch('/api/mt5/config')
            .then(async (res) => {
              if (!res.ok) return;
              const d = await safeParseJson(res);
              const cloudMt5 = boot.workspace.mt5Bridge;
              const needsCloudRestore = Boolean(
                cloudMt5?.mt5Login &&
                  cloudMt5?.keyHash &&
                  cloudMt5?.keySalt &&
                  (!d?.config?.hasKey ||
                    d.config.mt5Login !== cloudMt5.mt5Login ||
                    Boolean(d.config.enabled) !== Boolean(cloudMt5.enabled))
              );

              if (needsCloudRestore && cloudMt5) {
                const restoreRes = await apiFetch('/api/mt5/restore', {
                  method: 'POST',
                  body: JSON.stringify({
                    enabled: Boolean(cloudMt5.enabled),
                    mt5Login: cloudMt5.mt5Login,
                    symbolSuffix: cloudMt5.symbolSuffix || '',
                    magicNumber: cloudMt5.magicNumber || 202605,
                    slippagePoints: cloudMt5.slippagePoints || 30,
                    executionMode: cloudMt5.executionMode || 'BRIDGE_EA',
                    metaApiAccountId: cloudMt5.metaApiAccountId || '',
                    keyHash: cloudMt5.keyHash,
                    keySalt: cloudMt5.keySalt,
                    keyHint: cloudMt5.keyHint || '',
                  }),
                });
                if (restoreRes.ok) {
                  const restored = await safeParseJson(restoreRes);
                  if (restored?.config) {
                    mt5ConfigRef.current = restored.config;
                    setMt5Config(restored.config);
                  }
                  if (restored?.telemetry) {
                    setMt5Telemetry((prev) => mergeMt5TelemetrySafe(prev, restored.telemetry));
                  }
                  if (Array.isArray(restored?.orders) && restored.orders.length > 0) {
                    setMt5Orders(restored.orders);
                  }
                  return;
                }
              }

              if (d?.config) {
                const prevCfg = mt5ConfigRef.current;
                const merged: Mt5BridgeConfig = d.config.hasKey
                  ? d.config
                  : {
                      ...prevCfg,
                      mt5Login: d.config.mt5Login || prevCfg.mt5Login,
                      enabled: d.config.mt5Login ? d.config.enabled : prevCfg.enabled,
                    };
                mt5ConfigRef.current = merged;
                setMt5Config(merged);
              }
              if (d?.telemetry) {
                setMt5Telemetry((prev) => mergeMt5TelemetrySafe(prev, d.telemetry));
              }
              if (Array.isArray(d?.orders) && d.orders.length > 0) {
                setMt5Orders(d.orders);
              }
            })
            .catch(() => {});

          cloudUnsubRef.current = subscribeUserCloudWorkspace(fbUser.uid, {
            fallbackWorkspace: boot.workspace,
            onWorkspace: (ws) => {
              applyCloudWorkspace(ws, fbUser.uid);
              setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
            },
            onDrawings: (cloudDrws) => {
              lastSyncedDrawingsRef.current = cloudDrws;
              if (!drawingSyncTimerRef.current) {
                drawingsRef.current = cloudDrws;
                setDrawings(cloudDrws);
              }
              setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
            },
            onPositions: (cloudPos) => {
              positionsRef.current = cloudPos;
              setPositions(cloudPos);
              setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
            },
            onChatThreads: (cloudThreads) => {
              setChatThreads(cloudThreads);
              setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
            },
            onActivityHistory: (entries) => {
              setActivityHistory(entries);
            },
            onMt5Orders: (orders) => {
              setMt5Orders((prev) => {
                // Keep live backend statuses merged with cloud order receipts
                const serverMap = new Map(prev.map((o) => [o.id, o]));
                return orders.map((c) => serverMap.get(c.id) || c);
              });
            },
            onError: (msg) => {
              setCloudSyncStatus({ status: 'error', lastSyncedAt: null, errorMessage: msg });
            },
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Cloud sync error';
          setCloudSyncStatus({ status: 'error', lastSyncedAt: null, errorMessage: msg });
        }
      },
      () => {
        cloudUnsubRef.current?.();
        cloudUnsubRef.current = null;
        bootstrappedUidRef.current = null;
        mt5CloudVerifierRef.current = null;
        resetCloudSyncTrackers();
        tokenRef.current = null;
        firebaseUidRef.current = null;
        setAuthToken(null);
        setFirebaseUid(null);
        setIsGuest(true);
        setAuthReady(true);
        setCloudSyncStatus({ status: 'guest', lastSyncedAt: null });
        setActivityHistory([]);
        loadWorkspaceAndAuth();
      }
    );

    const flushPendingCloudSyncs = () => {
      const uid = firebaseUidRef.current;
      if (!uid) return;
      if (drawingSyncTimerRef.current) {
        clearTimeout(drawingSyncTimerRef.current);
        drawingSyncTimerRef.current = null;
        const baseline = lastSyncedDrawingsRef.current;
        const current = drawingsRef.current;
        const { upserts, deletes } = diffDrawingsForCloud(baseline, current);
        if (upserts.length > 0 || deletes.length > 0) {
          void syncDrawingsDiffToCloud(uid, baseline, current)
            .then(() => {
              lastSyncedDrawingsRef.current = current;
            })
            .catch(() => {});
        }
      }
      if (layoutSyncTimerRef.current) {
        clearTimeout(layoutSyncTimerRef.current);
        layoutSyncTimerRef.current = null;
        void syncWorkspacePatchToCloud(uid, { layouts: layoutsRef.current.slice(0, 25) }).catch(() => {});
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingCloudSyncs();
      }
    };
    window.addEventListener('pagehide', flushPendingCloudSyncs);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const quotePoll = setInterval(refreshMarketQuotes, 1000);
    const newsPoll = setInterval(() => refreshNews(false, true), 1000);
    return () => {
      window.removeEventListener('pagehide', flushPendingCloudSyncs);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushPendingCloudSyncs();
      cloudUnsubRef.current?.();
      unsubscribeAuth();
      clearInterval(quotePoll);
      clearInterval(newsPoll);
    };
  }, [applyCloudWorkspace, buildCloudSnapshot, loadWorkspaceAndAuth, refreshMarketQuotes, refreshNews, refreshCalendar]);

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
          const baseDelay = wasEverConnected
            ? Math.min(30_000, 1500 * 2 ** Math.min(failedAttempts - 1, 4))
            : 8000;
          const jitter = Math.round(Math.random() * 600);
          reconnectTimer = setTimeout(connect, baseDelay + jitter);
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

  const logActivity = useCallback(
    (entry: Omit<TerminalActivityEntry, 'id' | 'createdAt' | 'deviceLabel'>) => {
      const uid = firebaseUidRef.current;
      const localItem: TerminalActivityEntry = {
        ...entry,
        id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        deviceLabel: detectDeviceLabel(),
        createdAt: new Date().toISOString(),
      };
      setActivityHistory((prev) => [localItem, ...prev].slice(0, 150));
      if (uid) {
        logActivityToCloud(uid, entry).catch((err) => {
          console.error('[CloudActivity]', err);
        });
      }
    },
    []
  );

  const deleteActivityEntry = useCallback(async (id: string) => {
    setActivityHistory((prev) => prev.filter((e) => e.id !== id));
    const uid = firebaseUidRef.current;
    if (uid) {
      await deleteActivityEntryFromCloud(uid, id);
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const { token } = await googleSignIn();
    tokenRef.current = token;
    setAuthToken(token);
    setIsGuest(false);
  }, []);

  const logout = useCallback(async () => {
    cloudUnsubRef.current?.();
    cloudUnsubRef.current = null;
    bootstrappedUidRef.current = null;
    mt5CloudVerifierRef.current = null;
    resetCloudSyncTrackers();
    await logoutGoogle().catch(() => {});
    tokenRef.current = null;
    firebaseUidRef.current = null;
    setAuthToken(null);
    setFirebaseUid(null);
    setIsGuest(true);
    setCloudSyncStatus({ status: 'guest', lastSyncedAt: null });
    setActivityHistory([]);
    await loadWorkspaceAndAuth();
  }, [loadWorkspaceAndAuth]);

  const updateProfile = useCallback(
    async (patch: {
      name?: string;
      tier?: SubscriptionTier;
      timezone?: string;
      notificationSettings?: Partial<NotificationSettings>;
    }) => {
      const uid = firebaseUidRef.current;
      if (patch.timezone) setTimezone(patch.timezone);
      if (patch.notificationSettings) {
        setNotificationSettings((prev) => ({ ...prev, ...patch.notificationSettings }));
      }
      if (patch.name || patch.tier || patch.timezone) {
        setUser((prev) =>
          prev
            ? {
                ...prev,
                name: patch.name ? patch.name.trim() : prev.name,
                tier: patch.tier || prev.tier,
                timezone: patch.timezone || prev.timezone,
              }
            : prev
        );
      }

      if (uid) {
        const cloudPatch: Record<string, unknown> = {};
        if (patch.name) cloudPatch.name = patch.name.trim();
        if (patch.tier) cloudPatch.tier = patch.tier;
        if (patch.timezone) cloudPatch.timezone = patch.timezone;
        if (patch.notificationSettings) {
          cloudPatch.notificationSettings = {
            ...notifSettingsRef.current,
            ...patch.notificationSettings,
          };
        }
        await syncWorkspacePatchToCloud(uid, cloudPatch);
        setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
        apiFetch('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(patch) }).catch(() => {});
        return;
      }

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
      const uid = firebaseUidRef.current;
      if (uid) {
        await syncWorkspacePatchToCloud(uid, { watchlists: next.slice(0, 50) });
        setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
        apiFetch('/api/workspace/watchlists', {
          method: 'PUT',
          body: JSON.stringify({ watchlists: next }),
        }).catch(() => {});
        return;
      }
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
      const uid = firebaseUidRef.current;
      if (uid) {
        if (layoutSyncTimerRef.current) clearTimeout(layoutSyncTimerRef.current);
        layoutSyncTimerRef.current = setTimeout(() => {
          layoutSyncTimerRef.current = null;
          syncWorkspacePatchToCloud(uid, { layouts: next.slice(0, 25) })
            .then(() => setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() }))
            .catch((err) => setErrorBanner(err instanceof Error ? err.message : 'Cloud layout sync failed'));
        }, 1000);
        apiFetch('/api/workspace/layouts', {
          method: 'PUT',
          body: JSON.stringify({ layouts: next }),
        }).catch(() => {});
        return;
      }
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
      const uid = firebaseUidRef.current;
      if (uid) {
        await syncWorkspacePatchToCloud(uid, { chartAppearance: next });
        setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
      }
      await apiFetch('/api/workspace/appearance', {
        method: 'PUT',
        body: JSON.stringify({ chartAppearance: next }),
      }).catch(() => {});
    },
    [apiFetch]
  );

  const saveDrawingPrefs = useCallback(async (patch: Partial<DrawingToolbarPrefs>) => {
    const next: DrawingToolbarPrefs = { ...drawingPrefsRef.current, ...patch };
    drawingPrefsRef.current = next;
    setDrawingPrefs(next);
    if (patch.favoriteTools) {
      try {
        localStorage.setItem('sbt_fav_tools', JSON.stringify(patch.favoriteTools));
      } catch {
        // ignore
      }
    }
    const uid = firebaseUidRef.current;
    if (uid) {
      await syncWorkspacePatchToCloud(uid, {
        favoriteTools: next.favoriteTools.slice(0, 40),
        magnetMode: next.magnetMode,
        stayInDrawingMode: next.stayInDrawingMode,
        drawingsLocked: next.drawingsLocked,
        drawingsHidden: next.drawingsHidden,
        showFavoritesBar: next.showFavoritesBar,
      });
      setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
    }
  }, []);

  const saveDrawings = useCallback(
    async (next: DrawingObject[]) => {
      const prev = drawingsRef.current;
      drawingsRef.current = next;
      setDrawings(next);

      const added = next.filter((d) => !prev.some((p) => p.id === d.id));
      const deletedCount = prev.filter((p) => !next.some((d) => d.id === p.id)).length;
      if (added.length > 0) {
        const last = added[added.length - 1];
        logActivity({
          category: 'DRAWING',
          action: `${getToolDisplayName(last.type)} · ${last.symbol}`,
          detail: `Menambahkan drawing ${getToolDisplayName(last.type)} pada ${last.symbol}`,
          symbol: last.symbol,
        });
      } else if (deletedCount > 0) {
        logActivity({
          category: 'DRAWING',
          action: deletedCount > 1 ? `Hapus ${deletedCount} Drawing` : 'Hapus Drawing',
          detail: `Menghapus ${deletedCount} drawing dari chart`,
        });
      }

      const uid = firebaseUidRef.current;
      if (uid) {
        if (drawingSyncTimerRef.current) clearTimeout(drawingSyncTimerRef.current);
        const baseline = lastSyncedDrawingsRef.current;
        const delayMs = added.length > 0 || deletedCount > 0 ? 350 : 1100;
        drawingSyncTimerRef.current = setTimeout(() => {
          drawingSyncTimerRef.current = null;
          const { upserts, deletes } = diffDrawingsForCloud(baseline, drawingsRef.current);
          if (upserts.length === 0 && deletes.length === 0) return;
          syncDrawingsDiffToCloud(uid, baseline, drawingsRef.current)
            .then(() => {
              lastSyncedDrawingsRef.current = drawingsRef.current;
              setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
            })
            .catch((err) => {
              setCloudSyncStatus({
                status: 'error',
                lastSyncedAt: null,
                errorMessage: err instanceof Error ? err.message : 'Drawing sync failed',
              });
            });
        }, delayMs);
        apiFetch('/api/workspace/drawings', {
          method: 'PUT',
          body: JSON.stringify({ drawings: next }),
        }).catch(() => {});
        return;
      }

      await apiFetch('/api/workspace/drawings', {
        method: 'PUT',
        body: JSON.stringify({ drawings: next }),
      }).catch(() => {});
    },
    [apiFetch, logActivity]
  );

  const restoreMt5OnServerFromCloud = useCallback(async () => {
    const uid = firebaseUidRef.current;
    const verifier = mt5CloudVerifierRef.current;
    const cfg = mt5ConfigRef.current;
    if (!uid || !verifier?.keyHash || !verifier?.keySalt || !cfg.mt5Login) return null;
    try {
      const restoreRes = await apiFetch('/api/mt5/restore', {
        method: 'POST',
        body: JSON.stringify({
          enabled: Boolean(cfg.enabled),
          mt5Login: cfg.mt5Login,
          symbolSuffix: cfg.symbolSuffix || '',
          magicNumber: cfg.magicNumber || 202605,
          slippagePoints: cfg.slippagePoints || 30,
          executionMode: cfg.executionMode || 'BRIDGE_EA',
          metaApiAccountId: cfg.metaApiAccountId || '',
          keyHash: verifier.keyHash,
          keySalt: verifier.keySalt,
          keyHint: verifier.keyHint || '',
        }),
      });
      if (!restoreRes.ok) return null;
      return await safeParseJson(restoreRes);
    } catch {
      return null;
    }
  }, [apiFetch]);

  const mt5RefreshInFlightRef = useRef(false);

  const notifiedMt5OrderStatesRef = useRef<Set<string>>(new Set());

  const mt5ConnectedRef = useRef(false);
  useEffect(() => {
    mt5ConnectedRef.current = Boolean(mt5Telemetry.connected);
  }, [mt5Telemetry.connected]);

  const refreshMt5Status = useCallback(async (options?: { force?: boolean }) => {
    const force = Boolean(options?.force);
    const refreshedAt = new Date().toISOString();
    if (mt5RefreshInFlightRef.current) {
      if (!force) {
        return {
          ok: true,
          connected: mt5ConnectedRef.current,
          pendingCount: mt5OrdersRef.current.filter((o) => o.status === 'PENDING' || o.status === 'SENT').length,
          hasKey: Boolean(mt5ConfigRef.current.hasKey),
          enabled: Boolean(mt5ConfigRef.current.enabled),
          refreshedAt,
        };
      }
      // Wait briefly for the current background poll to complete so a manual Refresh click ALWAYS executes
      for (let i = 0; i < 16 && mt5RefreshInFlightRef.current; i++) {
        await new Promise((r) => setTimeout(r, 125));
      }
    }
    mt5RefreshInFlightRef.current = true;
    try {
      const res = await apiFetch(force ? '/api/mt5/config?refresh=1' : '/api/mt5/config');
      if (!res.ok) {
        const errData = await safeParseJson(res).catch(() => ({} as { error?: string }));
        return {
          ok: false,
          connected: false,
          pendingCount: mt5OrdersRef.current.filter((o) => o.status === 'PENDING' || o.status === 'SENT').length,
          hasKey: Boolean(mt5ConfigRef.current.hasKey),
          enabled: Boolean(mt5ConfigRef.current.enabled),
          error: errData?.error || `HTTP ${res.status}`,
          refreshedAt: new Date().toISOString(),
        };
      }
      let data = await safeParseJson(res);
      if (
        data?.config &&
        !data.config.hasKey &&
        firebaseUidRef.current &&
        mt5CloudVerifierRef.current?.keyHash &&
        mt5ConfigRef.current.mt5Login
      ) {
        const restored = await restoreMt5OnServerFromCloud();
        if (restored?.config) {
          data = restored;
        }
      }
      let latestCfg = mt5ConfigRef.current;
      if (data?.config) {
        const merged: Mt5BridgeConfig = data.config.hasKey
          ? data.config
          : {
              ...latestCfg,
              mt5Login: data.config.mt5Login || latestCfg.mt5Login,
              enabled: data.config.mt5Login ? data.config.enabled : latestCfg.enabled,
            };
        latestCfg = merged;
        if (JSON.stringify(mt5ConfigRef.current) !== JSON.stringify(merged)) {
          mt5ConfigRef.current = merged;
          setMt5Config(merged);
        }
      }
      if (data?.telemetry) {
        setMt5Telemetry((prev) => mergeMt5TelemetrySafe(prev, data.telemetry));
      }
      let pendingCount = mt5OrdersRef.current.filter((o) => o.status === 'PENDING' || o.status === 'SENT').length;
      if (Array.isArray(data?.orders)) {
        const prevMap = new Map(mt5OrdersRef.current.map((o) => [o.id, o]));
        const nowWebIso = new Date().toISOString();
        const incoming = (data.orders as Mt5OrderCommand[]).map((o) => {
          const old = prevMap.get(o.id);
          const terminalState = o.status === 'EXECUTED' || o.status === 'FAILED';
          if (!terminalState) return o;
          const webUpdatedAt = old?.timestamps?.webUpdatedAt || o.timestamps?.webUpdatedAt || nowWebIso;
          return {
            ...o,
            timestamps: {
              ...(o.timestamps || {}),
              webUpdatedAt,
            },
          };
        });
        pendingCount = incoming.filter((o) => o.status === 'PENDING' || o.status === 'SENT').length;
        const uid = firebaseUidRef.current;
        for (const o of incoming) {
          const old = prevMap.get(o.id);
          const stateKey = `${o.id}:${o.status}`;
          const updatedRecent = Boolean(o.updatedAt && Date.now() - Date.parse(o.updatedAt) < 20_000);
          const transitioned = Boolean(old && old.status !== o.status);
          if (
            (o.status === 'EXECUTED' || o.status === 'FAILED') &&
            (transitioned || (!old && updatedRecent)) &&
            !notifiedMt5OrderStatesRef.current.has(stateKey)
          ) {
            notifiedMt5OrderStatesRef.current.add(stateKey);
            if (notifiedMt5OrderStatesRef.current.size > 300) {
              notifiedMt5OrderStatesRef.current.clear();
            }
            if (uid) {
              syncMt5OrderToCloud(uid, o).catch(() => {});
            }
            if (o.status === 'FAILED') {
              setErrorBanner(
                `Order MT5 Gagal (${o.action} ${o.symbol}): ${formatMt5BrokerError(o.brokerMessage)}`
              );
            }
            const notif: AppNotification = {
              id: `notif_mt5ack_${Date.now()}_${o.id}`,
              title:
                o.status === 'EXECUTED'
                  ? `MT5 Terbuka: ${o.action} ${o.symbol}`
                  : `MT5 Gagal: ${o.action} ${o.symbol}`,
              body: o.mt5Ticket
                ? `Ticket #${o.mt5Ticket} · ${o.brokerMessage || ''}`
                : o.status === 'FAILED'
                  ? formatMt5BrokerError(o.brokerMessage)
                  : o.brokerMessage || '',
              severity: o.status === 'EXECUTED' ? 'success' : 'critical',
              createdAt: new Date().toISOString(),
              read: false,
            };
            setNotifications((prev) => [notif, ...prev].slice(0, 100));
          }
        }
        mt5OrdersRef.current = incoming;
        setMt5Orders((prev) =>
          JSON.stringify(prev) === JSON.stringify(incoming) ? prev : incoming
        );
      }
      const isConnected = Boolean(data?.telemetry?.connected);
      mt5ConnectedRef.current = isConnected;
      if (force && isConnected) {
        setErrorBanner((prev) =>
          prev && /belum diterima EA MT5|MT5.*terputus|gagal menyegarkan/i.test(prev) ? null : prev
        );
      }
      return {
        ok: true,
        connected: isConnected,
        pendingCount,
        hasKey: Boolean(latestCfg.hasKey),
        enabled: Boolean(latestCfg.enabled),
        refreshedAt: new Date().toISOString(),
      };
    } catch (err) {
      return {
        ok: false,
        connected: false,
        pendingCount: mt5OrdersRef.current.filter((o) => o.status === 'PENDING' || o.status === 'SENT').length,
        hasKey: Boolean(mt5ConfigRef.current.hasKey),
        enabled: Boolean(mt5ConfigRef.current.enabled),
        error: err instanceof Error ? err.message : 'Koneksi server gagal',
        refreshedAt: new Date().toISOString(),
      };
    } finally {
      mt5RefreshInFlightRef.current = false;
    }
  }, [apiFetch, restoreMt5OnServerFromCloud]);

  useEffect(() => {
    void refreshMt5Status();
  }, [refreshMt5Status, authToken]);

  const hasPendingMt5Orders = mt5Orders.some((o) => o.status === 'PENDING' || o.status === 'SENT');
  const shouldLivePollMt5 = Boolean(
    nav === 'mt5' ||
      hasPendingMt5Orders ||
      (mt5Config.enabled && mt5Config.hasKey) ||
      mt5Config.hasKey ||
      mt5Config.mt5Login ||
      mt5Telemetry.equity !== undefined
  );
  useEffect(() => {
    if (!shouldLivePollMt5) return;
    const tick = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void refreshMt5Status();
    };
    const t = setInterval(tick, 500);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshMt5Status();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [shouldLivePollMt5, refreshMt5Status]);

  const saveMt5Config = useCallback(
    async (payload: {
      enabled: boolean;
      mt5Login: string;
      mt5Key?: string;
      symbolSuffix?: string;
      magicNumber?: number;
      slippagePoints?: number;
      executionMode?: 'BRIDGE_EA' | 'METAAPI_CLOUD';
      metaApiAccountId?: string;
    }): Promise<Mt5BridgeConfig> => {
      const res = await apiFetch('/api/mt5/config', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      const data = await safeParseJson(res);
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan konfigurasi MT5.');
      }
      mt5ConfigRef.current = data.config;
      setMt5Config(data.config);
      if (data.cloudVerifier?.keyHash && data.cloudVerifier?.keySalt) {
        mt5CloudVerifierRef.current = data.cloudVerifier;
      }
      if (data.telemetry) setMt5Telemetry(data.telemetry);

      const uid = firebaseUidRef.current;
      if (uid) {
        syncWorkspacePatchToCloud(uid, {
          mt5Bridge: sanitizeMt5BridgeForCloud(
            data.config,
            data.cloudVerifier || mt5CloudVerifierRef.current || undefined
          ),
        }).catch(() => {});
      }

      logActivity({
        category: 'ENTRY',
        action: data.config.enabled ? `MT5 Sync Aktif (${data.config.mt5Login})` : 'MT5 Sync Nonaktif',
        detail: `Login MT5 ${data.config.mt5Login} · Mode ${data.config.executionMode}`,
      });

      return data.config as Mt5BridgeConfig;
    },
    [apiFetch, logActivity]
  );

  const disconnectMt5 = useCallback(async () => {
    const res = await apiFetch('/api/mt5/config', { method: 'DELETE' });
    const data = await safeParseJson(res);
    mt5CloudVerifierRef.current = null;
    if (res.ok && data?.config) {
      mt5ConfigRef.current = data.config;
      setMt5Config(data.config);
      if (data.telemetry) setMt5Telemetry(data.telemetry);
    } else {
      mt5ConfigRef.current = DEFAULT_MT5_CONFIG;
      setMt5Config(DEFAULT_MT5_CONFIG);
      setMt5Telemetry(DEFAULT_MT5_TELEMETRY);
    }
    const uid = firebaseUidRef.current;
    if (uid) {
      syncWorkspacePatchToCloud(uid, {
        mt5Bridge: sanitizeMt5BridgeForCloud(DEFAULT_MT5_CONFIG),
      }).catch(() => {});
    }
  }, [apiFetch]);

  const inFlightMt5RequestsRef = useRef<Set<string>>(new Set());

  const dispatchMt5Order = useCallback(
    async (payload: {
      positionId: string;
      action: Mt5OrderAction;
      symbol: string;
      side: 'LONG' | 'SHORT';
      lotSize: number;
      entryPrice: number;
      stopLoss: number;
      takeProfit: number;
      mt5Ticket?: number;
      requestId?: string;
      clientClickedAt?: string;
    }): Promise<Mt5OrderCommand | null> => {
      const requestId = payload.requestId || generateOrderRequestId();
      const clientClickedAt = payload.clientClickedAt || new Date().toISOString();
      if (inFlightMt5RequestsRef.current.has(requestId)) {
        return null;
      }
      inFlightMt5RequestsRef.current.add(requestId);
      try {
        if (mt5ConfigRef.current.enabled && !mt5ConfigRef.current.hasKey && firebaseUidRef.current && mt5CloudVerifierRef.current?.keyHash) {
          const restored = await restoreMt5OnServerFromCloud();
          if (restored?.config) {
            mt5ConfigRef.current = restored.config;
            setMt5Config(restored.config);
          }
        }
        if (!mt5ConfigRef.current.enabled || (!mt5ConfigRef.current.hasKey && !mt5CloudVerifierRef.current?.keyHash)) {
          return null;
        }
        const requestBody = JSON.stringify({
          ...payload,
          requestId,
          clientClickedAt,
        });
        let res = await apiFetch('/api/mt5/orders', {
          method: 'POST',
          body: requestBody,
        });
        if (res.status === 400 && firebaseUidRef.current && mt5CloudVerifierRef.current?.keyHash) {
          const restored = await restoreMt5OnServerFromCloud();
          if (restored?.config?.enabled) {
            mt5ConfigRef.current = restored.config;
            setMt5Config(restored.config);
            res = await apiFetch('/api/mt5/orders', {
              method: 'POST',
              body: requestBody,
            });
          }
        }
        const data = await safeParseJson(res);
        if (!res.ok) {
          setErrorBanner(data.error || 'Gagal mengirim sinyal ke MT5');
          return null;
        }
        const order = data.order as Mt5OrderCommand;
        setMt5Orders((prev) => {
          const next = [order, ...prev.filter((o) => o.id !== order.id)].slice(0, 100);
          mt5OrdersRef.current = next;
          return next;
        });
        if (order.status === 'FAILED') {
          setErrorBanner(
            `Order MT5 Gagal (${order.action} ${order.symbol}): ${formatMt5BrokerError(order.brokerMessage)}`
          );
        }

        const uid = firebaseUidRef.current;
        if (uid) {
          syncMt5OrderToCloud(uid, order).catch(() => {});
        }

        const notif: AppNotification = {
          id: `notif_mt5q_${Date.now()}_${order.id}`,
          title: `Sinyal MT5: ${order.action} ${order.symbol} (${order.side})`,
          body:
            order.status === 'EXECUTED'
              ? `Tereksekusi #${order.mt5Ticket || ''} · ${order.lotSize} lot`
              : `Login ${order.mt5Login} · ${order.lotSize} lot (${order.status})`,
          severity: order.status === 'FAILED' ? 'critical' : 'info',
          createdAt: new Date().toISOString(),
          read: false,
        };
        setNotifications((prev) => [notif, ...prev].slice(0, 100));

        if (typeof window !== 'undefined' && order.status !== 'EXECUTED' && order.status !== 'FAILED') {
          for (const delay of [250, 600, 1200, 2400]) {
            window.setTimeout(() => {
              void refreshMt5Status();
            }, delay);
          }
          if (order.action === 'OPEN') {
            window.setTimeout(() => {
              const latest = mt5OrdersRef.current.find((x) => x.id === order.id);
              if (latest && latest.status === 'PENDING') {
                setErrorBanner(
                  `Order ${order.symbol} belum diterima EA MT5 setelah 3,5 detik. Pastikan MT5 & EA SBT_MT5_AutoBridge v1.06 aktif (Algo Trading ON) dengan URL WebRequest yang sama.`
                );
              }
            }, 3500);
            window.setTimeout(() => {
              const latest = mt5OrdersRef.current.find((x) => x.id === order.id);
              if (latest && latest.status === 'SENT') {
                setErrorBanner(
                  `Order ${order.symbol} sudah dikirim ke MT5 namun belum mendapat konfirmasi broker setelah 6,5 detik. Cek tab Experts/Journal di MT5.`
                );
              }
            }, 6500);
          }
        }

        return order;
      } finally {
        inFlightMt5RequestsRef.current.delete(requestId);
      }
    },
    [apiFetch, refreshMt5Status, restoreMt5OnServerFromCloud]
  );

  const savePositions = useCallback(
    async (
      next: PortfolioPosition[],
      meta?: { clientClickedAt?: string; requestId?: string }
    ) => {
      const prev = positionsRef.current;
      positionsRef.current = next;
      setPositions(next);

      const actionClickedAt = meta?.clientClickedAt || new Date().toISOString();
      const baseRequestId = meta?.requestId || generateOrderRequestId();

      const createdList = next.filter((n) => !prev.some((p) => p.id === n.id));
      const closedList = next.filter((n) => {
        const old = prev.find((p) => p.id === n.id);
        return old && old.status === 'OPEN' && n.status === 'CLOSED';
      });
      const editedList = next.filter((n) => {
        const old = prev.find((p) => p.id === n.id);
        return (
          old &&
          old.status === 'OPEN' &&
          n.status === 'OPEN' &&
          (old.stopLoss !== n.stopLoss || old.takeProfit !== n.takeProfit || old.lotSize !== n.lotSize)
        );
      });

      const hasMt5Credentials = Boolean(mt5ConfigRef.current.hasKey || mt5CloudVerifierRef.current?.keyHash);
      const hasTradeAction = createdList.length > 0 || closedList.length > 0;
      if (hasTradeAction) {
        if (mt5ConfigRef.current.enabled && !hasMt5Credentials) {
          setErrorBanner(
            'Auto-Sync MT5 aktif, tetapi Kata Kunci MT5 belum tersimpan di server. Buka menu MT5 Auto-Sync lalu klik Simpan & Hubungkan MT5.'
          );
        } else if (!mt5ConfigRef.current.enabled && mt5ConfigRef.current.mt5Login) {
          setErrorBanner(
            `Entry tercatat di web, tetapi TIDAK dikirim ke MT5 karena Auto-Sync untuk Login ${mt5ConfigRef.current.mt5Login} sedang NONAKTIF. Aktifkan di menu MT5 Auto-Sync.`
          );
        }
      }
      const mt5Enabled = Boolean(mt5ConfigRef.current.enabled && hasMt5Credentials);

      createdList.forEach((created, idx) => {
        logActivity({
          category: 'ENTRY',
          action: `Entry ${created.side} ${created.symbol}`,
          detail: `${created.lotSize} lot @ ${created.entryPrice} (SL ${created.stopLoss} · TP ${created.takeProfit})`,
          symbol: created.symbol,
        });
        if (mt5Enabled) {
          void dispatchMt5Order({
            positionId: created.id,
            action: 'OPEN',
            symbol: created.symbol,
            side: created.side,
            lotSize: created.lotSize,
            entryPrice: created.entryPrice,
            stopLoss: created.stopLoss,
            takeProfit: created.takeProfit,
            clientClickedAt: actionClickedAt,
            requestId: idx === 0 && createdList.length === 1 ? baseRequestId : `${baseRequestId}_o_${created.id}`,
          });
        }
      });

      closedList.forEach((closed, idx) => {
        const realized = calculatePositionPnL(closed, closed.closePrice ?? closed.entryPrice);
        const sign = realized >= 0 ? '+' : '-';
        logActivity({
          category: 'ENTRY',
          action: `Close ${closed.side} ${closed.symbol}`,
          detail: `Ditutup @ ${closed.closePrice ?? closed.entryPrice} (${sign}$${Math.abs(realized).toLocaleString()})`,
          symbol: closed.symbol,
        });
        if (mt5Enabled) {
          void dispatchMt5Order({
            positionId: closed.id,
            action: 'CLOSE',
            symbol: closed.symbol,
            side: closed.side,
            lotSize: closed.lotSize,
            entryPrice: closed.closePrice ?? closed.entryPrice,
            stopLoss: closed.stopLoss,
            takeProfit: closed.takeProfit,
            clientClickedAt: actionClickedAt,
            requestId: idx === 0 && closedList.length === 1 && createdList.length === 0 ? baseRequestId : `${baseRequestId}_c_${closed.id}`,
          });
        }
      });

      editedList.forEach((editedSlTp, idx) => {
        logActivity({
          category: 'ENTRY',
          action: `Atur SL/TP ${editedSlTp.symbol}`,
          detail: `${editedSlTp.lotSize} lot · SL ${editedSlTp.stopLoss} · TP ${editedSlTp.takeProfit}`,
          symbol: editedSlTp.symbol,
        });
        if (mt5Enabled) {
          void dispatchMt5Order({
            positionId: editedSlTp.id,
            action: 'MODIFY_SLTP',
            symbol: editedSlTp.symbol,
            side: editedSlTp.side,
            lotSize: editedSlTp.lotSize,
            entryPrice: editedSlTp.entryPrice,
            stopLoss: editedSlTp.stopLoss,
            takeProfit: editedSlTp.takeProfit,
            clientClickedAt: actionClickedAt,
            requestId: idx === 0 && editedList.length === 1 && createdList.length === 0 && closedList.length === 0 ? baseRequestId : `${baseRequestId}_m_${editedSlTp.id}`,
          });
        }
      });

      const uid = firebaseUidRef.current;
      if (uid) {
        await syncPositionsDiffToCloud(uid, prev, next);
        setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
      }
      await apiFetch('/api/workspace/positions', {
        method: 'PUT',
        body: JSON.stringify({ positions: next }),
      }).catch(() => {});
    },
    [apiFetch, dispatchMt5Order, logActivity]
  );

  // Automatic SL / TP execution watcher on live market ticks for user-opened positions
  const autoClosingIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (quotesLoading) return;
    const openPositions = positionsRef.current.filter((p) => p.status === 'OPEN');
    if (openPositions.length === 0) return;

    const triggeredUpdates = new Map<string, { reason: 'TP' | 'SL'; closePrice: number; pos: PortfolioPosition }>();
    for (const pos of openPositions) {
      if (autoClosingIdsRef.current.has(pos.id)) continue;
      const q = quotes[pos.symbol];
      if (!q?.price) continue;
      const hit = evaluatePositionSlTpTrigger(pos, q.price);
      if (hit) {
        autoClosingIdsRef.current.add(pos.id);
        triggeredUpdates.set(pos.id, { ...hit, pos });
      }
    }

    if (triggeredUpdates.size === 0) return;

    const nowIso = new Date().toISOString();
    const nextPositions = positionsRef.current.map((p) => {
      const hit = triggeredUpdates.get(p.id);
      if (!hit) return p;
      return {
        ...p,
        status: 'CLOSED' as const,
        closePrice: hit.closePrice,
        closedAt: nowIso,
      };
    });

    void savePositions(nextPositions);
    for (const { reason, closePrice, pos } of triggeredUpdates.values()) {
      const pnl = calculatePositionPnL({ ...pos, status: 'CLOSED', closePrice }, closePrice);
      const sign = pnl >= 0 ? '+' : '-';
      const notif: AppNotification = {
        id: `notif_sltp_${Date.now()}_${pos.id}`,
        title: `${reason} Hit: ${pos.symbol} ${pos.side}`,
        body: `Ditutup otomatis @ ${closePrice} (${sign}$${Math.abs(pnl).toLocaleString()})`,
        severity: reason === 'TP' ? 'success' : 'warning',
        createdAt: nowIso,
        read: false,
      };
      setNotifications((prev) => [notif, ...prev].slice(0, 100));
    }
  }, [quotes, quotesLoading, savePositions]);

  const saveChatThread = useCallback(async (thread: ChatThread) => {
    setChatThreads((prev) => {
      const exists = prev.some((t) => t.id === thread.id);
      return exists ? prev.map((t) => (t.id === thread.id ? thread : t)) : [thread, ...prev];
    });
    const uid = firebaseUidRef.current;
    if (uid) {
      await syncChatThreadToCloud(uid, thread);
      setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
    }
  }, []);

  const saveAlerts = useCallback(
    async (next: TerminalAlert[]) => {
      setAlerts(next);
      const uid = firebaseUidRef.current;
      if (uid) {
        await syncWorkspacePatchToCloud(uid, { alerts: next.slice(0, 100) });
        setCloudSyncStatus({ status: 'synced', lastSyncedAt: new Date().toISOString() });
        apiFetch('/api/workspace/alerts', {
          method: 'PUT',
          body: JSON.stringify({ alerts: next }),
        }).catch(() => {});
        return;
      }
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
        const uid = firebaseUidRef.current;
        if (uid) {
          syncWorkspacePatchToCloud(uid, { notifications: next.slice(0, 50) }).catch(() => {});
        }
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
      const uid = firebaseUidRef.current;
      if (uid) {
        syncWorkspacePatchToCloud(uid, { notifications: next.slice(0, 50) }).catch(() => {});
      }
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
    const uid = firebaseUidRef.current;
    if (uid) {
      syncWorkspacePatchToCloud(uid, { activeSymbol: symbol }).catch(() => {});
    }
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
        firebaseUid,
        authReady,
        cloudSyncStatus,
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
        drawingPrefs,
        saveDrawingPrefs,
        drawings,
        saveDrawings,
        positions,
        savePositions,
        chatThreads,
        saveChatThread,
        setChatThreadsState: setChatThreads,
        activityHistory,
        logActivity,
        deleteActivityEntry,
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
        mt5Config,
        mt5Telemetry,
        mt5Orders,
        refreshMt5Status,
        saveMt5Config,
        disconnectMt5,
        dispatchMt5Order,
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
