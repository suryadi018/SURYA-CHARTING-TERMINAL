import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppNotification,
  ChartAppearance,
  ChatThread,
  DrawingObject,
  Mt5AccountTelemetry,
  Mt5BridgeConfig,
  Mt5OrderCommand,
  PortfolioPosition,
  SavedChartLayout,
  SubscriptionTier,
  TerminalAlert,
  UserProfile,
  Watchlist,
} from '../src/types/terminal';
import { DEFAULT_CHART_APPEARANCE } from '../src/lib/chartUtils';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
  resetCode?: string;
}

export interface StoredMt5Config {
  enabled: boolean;
  mt5Login: string;
  secretHash: string;
  secretSalt: string;
  keyHint: string;
  symbolSuffix: string;
  magicNumber: number;
  slippagePoints: number;
  executionMode: 'BRIDGE_EA' | 'METAAPI_CLOUD';
  metaApiAccountId?: string;
  updatedAt?: string;
}

export interface UserWorkspace {
  watchlists: Watchlist[];
  layouts: SavedChartLayout[];
  chartAppearance: ChartAppearance;
  drawings: DrawingObject[];
  positions: PortfolioPosition[];
  alerts: TerminalAlert[];
  notifications: AppNotification[];
  chatThreads: ChatThread[];
  aiDailyUsage: { date: string; count: number };
  notificationSettings: {
    browserEnabled: boolean;
    emailEnabled: boolean;
    emailAddress: string;
    telegramEnabled: boolean;
    telegramChatId: string;
  };
  mt5Config: StoredMt5Config;
  mt5Telemetry: Mt5AccountTelemetry;
  mt5Orders: Mt5OrderCommand[];
}

interface StoreData {
  users: Record<string, StoredUser>;
  workspaces: Record<string, UserWorkspace>;
  mt5BrowserActiveAt?: number;
}

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL_ENV);
const DATA_DIR = IS_SERVERLESS ? '/tmp/sbt-data' : path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'sbt-store.json');

// Session signing secret read from env or ephemeral in-memory random bytes (per security guidelines)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function getTierLimits(tier: SubscriptionTier) {
  switch (tier) {
    case 'FREE':
      return {
        maxIndicators: 3,
        maxWatchlists: 1,
        maxAlerts: 3,
        maxAiPerDay: 15,
        allowMultiLayout: false,
        allowAdvancedMacro: false,
        historicalBars: 1500,
      };
    case 'PRO':
      return {
        maxIndicators: 99,
        maxWatchlists: 10,
        maxAlerts: 50,
        maxAiPerDay: 150,
        allowMultiLayout: true,
        allowAdvancedMacro: true,
        historicalBars: 5000,
      };
    case 'INSTITUTIONAL':
      return {
        maxIndicators: 999,
        maxWatchlists: 50,
        maxAlerts: 500,
        maxAiPerDay: 1000,
        allowMultiLayout: true,
        allowAdvancedMacro: true,
        historicalBars: 10000,
      };
  }
}

function createDefaultWorkspace(): UserWorkspace {
  const now = new Date().toISOString();
  return {
    watchlists: [
      {
        id: 'wl_macro_core',
        name: 'Institutional Macro Core',
        symbols: ['XAUUSD', 'DXY', 'EURUSD', 'GBPUSD', 'USDJPY', 'BTCUSD', 'ETHUSD', 'SOLUSD', 'SPX500', 'US10Y', 'WTI'],
      },
      {
        id: 'wl_crypto_247',
        name: 'Crypto Spot 24/7',
        symbols: ['BTCUSD', 'ETHUSD', 'SOLUSD', 'BNBUSD', 'XRPUSD', 'AVAXUSD', 'ADAUSD', 'DOGEUSD', 'LINKUSD', 'DOTUSD', 'TONUSD', 'SUIUSD', 'LTCUSD', 'NEARUSD', 'TRXUSD', 'UNIUSD', 'PEPEUSD', 'SHIBUSD'],
      },
      {
        id: 'wl_idx_equities',
        name: 'Global & IDX Equities',
        symbols: ['NVDA', 'AAPL', 'MSFT', 'NAS100', 'BBCA.JK', 'BBRI.JK', 'TLKM.JK'],
      },
    ],
    layouts: [
      {
        id: 'layout_default',
        name: 'Gold & Macro Dual View',
        grid: '1x1',
        panes: [
          {
            paneId: 'pane_1',
            symbol: 'XAUUSD',
            timeframe: '15m',
            chartType: 'candlestick',
            indicators: [
              {
                instanceId: 'ema_20_init',
                id: 'EMA',
                name: 'Exponential Moving Average (EMA)',
                category: 'Trend',
                placement: 'overlay',
                visible: true,
                color: '#2962FF',
                source: 'close',
                lineWidth: 2,
                lineStyle: 'solid',
                opacity: 1,
                params: { period: 20 },
              },
              {
                instanceId: 'rsi_14_init',
                id: 'RSI',
                name: 'Relative Strength Index (RSI)',
                category: 'Momentum',
                placement: 'oscillator',
                visible: true,
                color: '#06B6D4',
                source: 'close',
                lineWidth: 2,
                lineStyle: 'solid',
                opacity: 1,
                params: { period: 14 },
              },
            ],
          },
        ],
        updatedAt: now,
      },
    ],
    chartAppearance: { ...DEFAULT_CHART_APPEARANCE },
    drawings: [],
    positions: [
      {
        id: 'pos_demo_1',
        symbol: 'XAUUSD',
        side: 'LONG',
        entryPrice: 2632.5,
        stopLoss: 2615.0,
        takeProfit: 2685.0,
        lotSize: 0.25,
        status: 'OPEN',
        openedAt: new Date(Date.now() - 86400 * 1000 * 2).toISOString(),
        notes: 'Breakout above daily order block with falling US10Y real yields',
      },
      {
        id: 'pos_demo_2',
        symbol: 'EURUSD',
        side: 'SHORT',
        entryPrice: 1.062,
        stopLoss: 1.067,
        takeProfit: 1.051,
        lotSize: 0.5,
        status: 'CLOSED',
        closePrice: 1.0525,
        openedAt: new Date(Date.now() - 86400 * 1000 * 5).toISOString(),
        closedAt: new Date(Date.now() - 86400 * 1000 * 3).toISOString(),
        notes: 'DXY impulse rejection at weekly supply zone',
      },
    ],
    alerts: [
      {
        id: 'alert_demo_1',
        type: 'PRICE',
        symbol: 'XAUUSD',
        condition: 'ABOVE',
        targetValue: 2700,
        message: 'XAUUSD crossed institutional psychological $2,700 level',
        channels: ['web', 'browser'],
        active: true,
        triggered: false,
        createdAt: now,
      },
    ],
    notifications: [
      {
        id: 'notif_welcome',
        title: 'Surya Baffet Terminal Ready',
        body: 'Live market adapters, Macro Radar RSS feeds, Economic Calendar (WIB), and Surya AI are connected.',
        severity: 'info',
        createdAt: now,
        read: false,
      },
    ],
    chatThreads: [
      {
        id: 'thread_default',
        title: 'Gold & USD Macro Outlook',
        messages: [],
        updatedAt: now,
      },
    ],
    aiDailyUsage: { date: now.slice(0, 10), count: 0 },
    notificationSettings: {
      browserEnabled: true,
      emailEnabled: false,
      emailAddress: '',
      telegramEnabled: false,
      telegramChatId: '',
    },
    mt5Config: createDefaultMt5Config(),
    mt5Telemetry: createDefaultMt5Telemetry(),
    mt5Orders: [],
  };
}

export function createDefaultMt5Config(): StoredMt5Config {
  return {
    enabled: false,
    mt5Login: '',
    secretHash: '',
    secretSalt: '',
    keyHint: '',
    symbolSuffix: '',
    magicNumber: 202605,
    slippagePoints: 30,
    executionMode: 'BRIDGE_EA',
    metaApiAccountId: '',
  };
}

export function createDefaultMt5Telemetry(): Mt5AccountTelemetry {
  return {
    connected: false,
    lastHeartbeatAt: null,
    metaApiConfigured: Boolean(process.env.METAAPI_TOKEN?.trim()),
  };
}

export function sanitizeMt5Config(cfg?: StoredMt5Config | null): Mt5BridgeConfig {
  const c = cfg || createDefaultMt5Config();
  return {
    enabled: Boolean(c.enabled),
    mt5Login: c.mt5Login || '',
    hasKey: Boolean(c.secretHash && c.secretSalt),
    keyHint: c.keyHint || undefined,
    symbolSuffix: c.symbolSuffix || '',
    magicNumber: Number.isFinite(c.magicNumber) ? c.magicNumber : 202605,
    slippagePoints: Number.isFinite(c.slippagePoints) ? c.slippagePoints : 30,
    executionMode: c.executionMode === 'METAAPI_CLOUD' ? 'METAAPI_CLOUD' : 'BRIDGE_EA',
    metaApiAccountId: c.metaApiAccountId || undefined,
  };
}

let store: StoreData = {
  users: {},
  workspaces: {
    guest: createDefaultWorkspace(),
  },
};

function getCloudKvConfig(): { url: string; token: string } | null {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url || !token) return null;
  return { url, token };
}

const KV_STORE_KEY = 'sbt_store_v1';
let lastKvSyncAt = 0;
let lastKvWriteAt = 0;
let lastMt5BrowserActiveAt = 0;
let pendingKvSyncPromise: Promise<void> | null = null;
let pendingKvWritePromise: Promise<void> | null = null;

export function markMt5BrowserActive(): void {
  const now = Date.now();
  lastMt5BrowserActiveAt = now;
  store.mt5BrowserActiveAt = Math.max(store.mt5BrowserActiveAt || 0, now);
}

export function isMt5BrowserActive(): boolean {
  const activeAt = Math.max(lastMt5BrowserActiveAt, store.mt5BrowserActiveAt || 0);
  return Date.now() - activeAt <= 25_000;
}

function loadStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreData;
      if (parsed && typeof parsed === 'object') {
        store = {
          users: parsed.users || {},
          workspaces: parsed.workspaces || { guest: createDefaultWorkspace() },
          mt5BrowserActiveAt: typeof parsed.mt5BrowserActiveAt === 'number' ? parsed.mt5BrowserActiveAt : 0,
        };
      }
    }
    if (!store.workspaces.guest) {
      store.workspaces.guest = createDefaultWorkspace();
    }
  } catch (err) {
    console.error('[Store] Failed to load sbt-store.json, using fresh workspace:', err);
  }
}

function mt5OrderStatusRank(status: UserWorkspace['mt5Orders'][number]['status']): number {
  if (status === 'EXECUTED' || status === 'FAILED') return 3;
  if (status === 'SENT') return 2;
  return 1;
}

export function mergeMt5OrdersUnion(
  localOrders: UserWorkspace['mt5Orders'] = [],
  remoteOrders: UserWorkspace['mt5Orders'] = []
): UserWorkspace['mt5Orders'] {
  const byId = new Map<string, UserWorkspace['mt5Orders'][number]>();
  for (const ord of [...remoteOrders, ...localOrders]) {
    if (!ord || !ord.id) continue;
    const prev = byId.get(ord.id);
    if (!prev) {
      byId.set(ord.id, ord);
      continue;
    }
    const prevRank = mt5OrderStatusRank(prev.status);
    const nextRank = mt5OrderStatusRank(ord.status);
    if (nextRank > prevRank) {
      byId.set(ord.id, ord);
    } else if (nextRank === prevRank && String(ord.updatedAt || '') >= String(prev.updatedAt || '')) {
      byId.set(ord.id, ord);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 150);
}

function mergeRemoteIntoLocalStore(parsed: StoreData): void {
  if (!parsed || typeof parsed !== 'object') return;
  const nextWorkspaces: Record<string, UserWorkspace> = { ...store.workspaces };
  for (const [uid, remoteWs] of Object.entries(parsed.workspaces || {})) {
    const localWs = nextWorkspaces[uid];
    if (!localWs) {
      nextWorkspaces[uid] = remoteWs;
      continue;
    }
    const localHb = localWs.mt5Telemetry?.lastHeartbeatAt
      ? Date.parse(localWs.mt5Telemetry.lastHeartbeatAt)
      : 0;
    const remoteHb = remoteWs.mt5Telemetry?.lastHeartbeatAt
      ? Date.parse(remoteWs.mt5Telemetry.lastHeartbeatAt)
      : 0;
    const localCfgAt = String(localWs.mt5Config?.updatedAt || '');
    const remoteCfgAt = String(remoteWs.mt5Config?.updatedAt || '');
    const nextMt5Config =
      localCfgAt > remoteCfgAt
        ? localWs.mt5Config
        : remoteCfgAt > localCfgAt
        ? remoteWs.mt5Config
        : localWs.mt5Config?.secretHash
        ? localWs.mt5Config
        : remoteWs.mt5Config;

    nextWorkspaces[uid] = {
      ...remoteWs,
      ...localWs,
      positions:
        Array.isArray(localWs.positions) && localWs.positions.length >= (remoteWs.positions?.length || 0)
          ? localWs.positions
          : remoteWs.positions,
      mt5Config: nextMt5Config,
      mt5Telemetry: localHb >= remoteHb ? localWs.mt5Telemetry : remoteWs.mt5Telemetry,
      mt5Orders: mergeMt5OrdersUnion(localWs.mt5Orders, remoteWs.mt5Orders),
    };
  }
  const mergedBrowserActiveAt = Math.max(
    lastMt5BrowserActiveAt,
    store.mt5BrowserActiveAt || 0,
    typeof parsed.mt5BrowserActiveAt === 'number' ? parsed.mt5BrowserActiveAt : 0
  );
  lastMt5BrowserActiveAt = mergedBrowserActiveAt;
  store = {
    users: { ...store.users, ...(parsed.users || {}) },
    workspaces: nextWorkspaces,
    mt5BrowserActiveAt: mergedBrowserActiveAt,
  };
  if (!store.workspaces.guest) {
    store.workspaces.guest = createDefaultWorkspace();
  }
}

async function fetchStoreSnapshotFromCloudKv(kv: { url: string; token: string }): Promise<StoreData | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(kv.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['GET', KV_STORE_KEY]),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { result?: string | null } | null;
    if (!data?.result || typeof data.result !== 'string') return null;
    return JSON.parse(data.result) as StoreData;
  } finally {
    clearTimeout(timer);
  }
}

export async function syncStoreFromCloudKv(
  options: boolean | { force?: boolean; minIntervalMs?: number } = false
): Promise<void> {
  const kv = getCloudKvConfig();
  if (!kv) return;
  const force = typeof options === 'boolean' ? options : Boolean(options.force);
  const customMin = typeof options === 'object' ? options.minIntervalMs : undefined;
  const now = Date.now();
  const minIntervalMs = force
    ? 0
    : typeof customMin === 'number'
    ? customMin
    : isMt5BrowserActive()
    ? 150
    : 4000;
  if (now - lastKvSyncAt < minIntervalMs) return;
  if (pendingKvSyncPromise) {
    await pendingKvSyncPromise;
    return;
  }

  pendingKvSyncPromise = (async () => {
    try {
      const parsed = await fetchStoreSnapshotFromCloudKv(kv);
      lastKvSyncAt = Date.now();
      if (parsed) {
        mergeRemoteIntoLocalStore(parsed);
      }
    } catch {
      // fallback to local in-memory/tmp store cleanly
    } finally {
      pendingKvSyncPromise = null;
    }
  })();

  await pendingKvSyncPromise;
}

export async function saveStoreToCloudKv(force = false): Promise<void> {
  const kv = getCloudKvConfig();
  if (!kv) return;
  const now = Date.now();
  const minWriteMs = force ? 0 : isMt5BrowserActive() ? 900 : 20_000;
  if (now - lastKvWriteAt < minWriteMs) return;
  if (pendingKvWritePromise) {
    if (!force) return;
    await pendingKvWritePromise;
  }

  pendingKvWritePromise = (async () => {
    try {
      // Always merge latest remote orders/config/telemetry before writing so another Vercel instance's telemetry write never erases a queued PENDING order
      const remote = await fetchStoreSnapshotFromCloudKv(kv).catch(() => null);
      if (remote) {
        mergeRemoteIntoLocalStore(remote);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(kv.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', KV_STORE_KEY, JSON.stringify(store)]),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        lastKvWriteAt = Date.now();
        lastKvSyncAt = lastKvWriteAt;
      }
    } catch {
      // ignore transient KV write errors
    } finally {
      pendingKvWritePromise = null;
    }
  })();

  await pendingKvWritePromise;
}

export function saveStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('[Store] Failed to persist sbt-store.json:', err);
  }
}

export async function saveStoreAsync(options?: { forceKv?: boolean; skipKv?: boolean }): Promise<void> {
  saveStore();
  if (!options?.skipKv) {
    await saveStoreToCloudKv(Boolean(options?.forceKv));
  }
}

loadStore();

export function hashPassword(password: string, salt?: string) {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash, salt: usedSalt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signAuthToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAuthToken(token?: string | null): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { uid: string; exp: number };
    if (!decoded.uid || decoded.exp < Date.now()) return null;
    return decoded.uid;
  } catch {
    return null;
  }
}

export function registerUser(email: string, password: string, name: string): { user: UserProfile; token: string } {
  const normalized = email.trim().toLowerCase();
  const existing = Object.values(store.users).find((u) => u.email === normalized);
  if (existing) {
    throw new Error('Account with this email already exists.');
  }
  const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
  const { hash, salt } = hashPassword(password);
  const newUser: StoredUser = {
    id,
    email: normalized,
    name: name.trim() || normalized.split('@')[0],
    tier: 'PRO',
    timezone: 'Asia/Jakarta',
    createdAt: new Date().toISOString(),
    passwordHash: hash,
    passwordSalt: salt,
  };
  store.users[id] = newUser;
  store.workspaces[id] = createDefaultWorkspace();
  saveStore();
  return { user: sanitizeUser(newUser), token: signAuthToken(id) };
}

export function loginUser(email: string, password: string): { user: UserProfile; token: string } {
  const normalized = email.trim().toLowerCase();
  const found = Object.values(store.users).find((u) => u.email === normalized);
  if (!found || !verifyPassword(password, found.passwordHash, found.passwordSalt)) {
    throw new Error('Invalid email or password.');
  }
  return { user: sanitizeUser(found), token: signAuthToken(found.id) };
}

export function sanitizeUser(u: StoredUser): UserProfile {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    tier: u.tier,
    timezone: u.timezone,
    avatarUrl: u.avatarUrl,
    provider: u.provider || 'google',
    createdAt: u.createdAt,
  };
}

export function upsertGoogleUser(profile: {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
}): UserProfile {
  const existing = store.users[profile.id];
  if (existing) {
    existing.email = profile.email;
    if (profile.name) existing.name = profile.name;
    if (profile.avatarUrl) existing.avatarUrl = profile.avatarUrl;
    existing.provider = 'google';
    saveStore();
    return sanitizeUser(existing);
  }
  const newUser: StoredUser = {
    id: profile.id,
    email: profile.email,
    name: profile.name || profile.email.split('@')[0],
    tier: 'PRO',
    timezone: 'Asia/Jakarta',
    avatarUrl: profile.avatarUrl,
    provider: 'google',
    createdAt: new Date().toISOString(),
    passwordHash: '',
    passwordSalt: '',
  };
  store.users[profile.id] = newUser;
  if (!store.workspaces[profile.id]) {
    store.workspaces[profile.id] = createDefaultWorkspace();
  }
  saveStore();
  return sanitizeUser(newUser);
}

export function getUserById(userId: string): UserProfile | null {
  if (userId === 'guest') {
    return {
      id: 'guest',
      email: 'desk@suryabaffet.terminal',
      name: 'Surya Desk',
      tier: 'INSTITUTIONAL',
      timezone: 'Asia/Jakarta',
      provider: 'guest',
      createdAt: new Date().toISOString(),
    };
  }
  const u = store.users[userId];
  return u ? sanitizeUser(u) : null;
}

export function updateUserAccount(
  userId: string,
  updates: Partial<Pick<UserProfile, 'name' | 'tier' | 'timezone'>>
): UserProfile {
  if (userId === 'guest') {
    return {
      id: 'guest',
      email: 'desk@suryabaffet.terminal',
      name: updates.name || 'Institutional Desk (Guest)',
      tier: updates.tier || 'INSTITUTIONAL',
      timezone: updates.timezone || 'Asia/Jakarta',
      createdAt: new Date().toISOString(),
    };
  }
  const u = store.users[userId];
  if (!u) throw new Error('User not found.');
  if (updates.name) u.name = updates.name.trim();
  if (updates.tier) u.tier = updates.tier;
  if (updates.timezone) u.timezone = updates.timezone;
  saveStore();
  return sanitizeUser(u);
}

export function requestPasswordReset(email: string): string {
  const normalized = email.trim().toLowerCase();
  const found = Object.values(store.users).find((u) => u.email === normalized);
  if (!found) {
    throw new Error('No registered account found for this email.');
  }
  const code = crypto.randomInt(100000, 999999).toString();
  found.resetCode = code;
  saveStore();
  return code;
}

export function completePasswordReset(email: string, code: string, newPassword: string): void {
  const normalized = email.trim().toLowerCase();
  const found = Object.values(store.users).find((u) => u.email === normalized);
  if (!found || !found.resetCode || found.resetCode !== code.trim()) {
    throw new Error('Invalid reset verification code.');
  }
  const { hash, salt } = hashPassword(newPassword);
  found.passwordHash = hash;
  found.passwordSalt = salt;
  delete found.resetCode;
  saveStore();
}

export function getWorkspace(userId: string): UserWorkspace {
  let dirty = false;
  if (!store.workspaces[userId]) {
    store.workspaces[userId] = createDefaultWorkspace();
    dirty = true;
  } else {
    const ws = store.workspaces[userId];
    if (!ws.chartAppearance) {
      ws.chartAppearance = { ...DEFAULT_CHART_APPEARANCE };
      dirty = true;
    }
    if (!ws.mt5Config) {
      ws.mt5Config = createDefaultMt5Config();
      dirty = true;
    }
    if (!ws.mt5Telemetry) {
      ws.mt5Telemetry = createDefaultMt5Telemetry();
      dirty = true;
    }
    if (!Array.isArray(ws.mt5Orders)) {
      ws.mt5Orders = [];
      dirty = true;
    }
  }
  if (dirty) {
    saveStore();
  }
  return store.workspaces[userId];
}

const verifiedMt5CredentialCache = new Map<string, number>();

function buildMt5CredCacheDigest(
  uid: string,
  mt5Login: string,
  secretHash: string,
  secretSalt: string,
  rawKey: string
): string {
  return crypto
    .createHmac('sha256', secretSalt)
    .update(`${uid}:${mt5Login}:${secretHash}:${rawKey}`)
    .digest('hex');
}

export function clearMt5CredentialCache(): void {
  verifiedMt5CredentialCache.clear();
}

export function findWorkspaceByMt5Credentials(
  mt5Login: string,
  mt5Key: string
): { uid: string; workspace: UserWorkspace } | null {
  const cleanLogin = mt5Login.trim();
  const cleanKey = mt5Key.trim();
  if (!cleanLogin || !cleanKey) return null;

  const entries = Object.entries(store.workspaces).sort(([, a], [, b]) =>
    String(b.mt5Config?.updatedAt || '').localeCompare(String(a.mt5Config?.updatedAt || ''))
  );

  const now = Date.now();
  const matches: Array<{ uid: string; workspace: UserWorkspace; hasPending: boolean; updatedAt: string }> = [];

  for (const [uid, ws] of entries) {
    const cfg = ws.mt5Config;
    if (!cfg || !cfg.enabled || !cfg.secretHash || !cfg.secretSalt) continue;
    if (cfg.mt5Login !== cleanLogin) continue;

    const digest = buildMt5CredCacheDigest(uid, cleanLogin, cfg.secretHash, cfg.secretSalt, cleanKey);
    const cachedUntil = verifiedMt5CredentialCache.get(digest);
    const verified =
      Boolean(cachedUntil && cachedUntil > now) ||
      verifyPassword(cleanKey, cfg.secretHash, cfg.secretSalt);

    if (verified) {
      if (!cachedUntil || cachedUntil <= now) {
        if (verifiedMt5CredentialCache.size > 200) {
          verifiedMt5CredentialCache.clear();
        }
        verifiedMt5CredentialCache.set(digest, now + 10 * 60_000);
      }
      const hasPending = Array.isArray(ws.mt5Orders) && ws.mt5Orders.some((o) => o.status === 'PENDING');
      matches.push({ uid, workspace: ws, hasPending, updatedAt: String(cfg.updatedAt || '') });
    }
  }

  if (matches.length === 0) return null;
  matches.sort((a, b) => {
    if (a.hasPending !== b.hasPending) return a.hasPending ? -1 : 1;
    const aIsGuest = a.uid === 'guest';
    const bIsGuest = b.uid === 'guest';
    if (aIsGuest !== bIsGuest) return aIsGuest ? 1 : -1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  return { uid: matches[0].uid, workspace: matches[0].workspace };
}
