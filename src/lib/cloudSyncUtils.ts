import type {
  ActivityCategory,
  ChatThread,
  DrawingObject,
  Mt5BridgeConfig,
  Mt5OrderAction,
  Mt5OrderCommand,
  Mt5OrderStatus,
  PortfolioPosition,
  TerminalActivityEntry,
} from '../types/terminal';

const SAFE_ID_RE = /[^a-zA-Z0-9_-]/g;

export function sanitizeDocId(rawId: string, fallbackPrefix = 'doc'): string {
  const cleaned = String(rawId || '').replace(SAFE_ID_RE, '_').slice(0, 128);
  if (cleaned.length >= 1) return cleaned;
  return `${fallbackPrefix}_${Date.now()}`;
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function sanitizeDrawingForCloud(drawing: DrawingObject, ownerId: string): Record<string, unknown> {
  const safeId = sanitizeDocId(drawing.id, 'drw');
  const points = (drawing.points || []).slice(0, 2000).map((p) => ({
    time: Number(p.time) || 0,
    price: Number(p.price) || 0,
  }));
  if (points.length === 0) {
    points.push({ time: Math.floor(Date.now() / 1000), price: 0 });
  }

  const base: Record<string, unknown> = {
    ownerId,
    id: safeId,
    symbol: String(drawing.symbol || 'XAUUSD').slice(0, 32),
    type: String(drawing.type || 'trendline').slice(0, 40),
    points,
    color: String(drawing.color || '#2962FF').slice(0, 32),
    createdAtIso: String(drawing.createdAt || new Date().toISOString()).slice(0, 64),
  };

  if (typeof drawing.strokeWidth === 'number') base.strokeWidth = drawing.strokeWidth;
  if (typeof drawing.lineStyle === 'string') base.lineStyle = drawing.lineStyle.slice(0, 16);
  if (typeof drawing.fillColor === 'string') base.fillColor = drawing.fillColor.slice(0, 32);
  if (typeof drawing.fillOpacity === 'number') base.fillOpacity = drawing.fillOpacity;
  if (typeof drawing.extendLeft === 'boolean') base.extendLeft = drawing.extendLeft;
  if (typeof drawing.extendRight === 'boolean') base.extendRight = drawing.extendRight;
  if (typeof drawing.showMiddlePoint === 'boolean') base.showMiddlePoint = drawing.showMiddlePoint;
  if (typeof drawing.showPriceLabels === 'boolean') base.showPriceLabels = drawing.showPriceLabels;
  if (typeof drawing.showStats === 'boolean') base.showStats = drawing.showStats;
  if (typeof drawing.text === 'string') base.text = drawing.text.slice(0, 1000);
  if (typeof drawing.textColor === 'string') base.textColor = drawing.textColor.slice(0, 32);
  if (typeof drawing.fontSize === 'number') base.fontSize = drawing.fontSize;
  if (typeof drawing.bold === 'boolean') base.bold = drawing.bold;
  if (typeof drawing.italic === 'boolean') base.italic = drawing.italic;
  if (typeof drawing.textAlign === 'string') base.textAlign = drawing.textAlign.slice(0, 16);
  if (typeof drawing.riskAmount === 'number') base.riskAmount = drawing.riskAmount;
  if (typeof drawing.accountSize === 'number') base.accountSize = drawing.accountSize;
  if (Array.isArray(drawing.fibLevels)) base.fibLevels = drawing.fibLevels.slice(0, 32);
  if (Array.isArray(drawing.fibConfigs)) base.fibConfigs = stripUndefinedDeep(drawing.fibConfigs.slice(0, 32));
  if (typeof drawing.fibTrendLineVisible === 'boolean') base.fibTrendLineVisible = drawing.fibTrendLineVisible;
  if (typeof drawing.fibTrendLineColor === 'string') base.fibTrendLineColor = drawing.fibTrendLineColor.slice(0, 32);
  if (typeof drawing.fibTrendLineStyle === 'string') base.fibTrendLineStyle = drawing.fibTrendLineStyle.slice(0, 16);
  if (drawing.fibOneColor === null || typeof drawing.fibOneColor === 'string') {
    base.fibOneColor = drawing.fibOneColor === null ? null : drawing.fibOneColor.slice(0, 32);
  }
  if (typeof drawing.fibShowBackground === 'boolean') base.fibShowBackground = drawing.fibShowBackground;
  if (typeof drawing.fibBgOpacity === 'number') base.fibBgOpacity = drawing.fibBgOpacity;
  if (drawing.visibility && typeof drawing.visibility === 'object') {
    base.visibility = stripUndefinedDeep(drawing.visibility);
  }
  if (typeof drawing.locked === 'boolean') base.locked = drawing.locked;
  if (typeof drawing.visible === 'boolean') base.visible = drawing.visible;

  return base;
}

export function deserializeDrawingFromCloud(docData: Record<string, unknown>): DrawingObject {
  const {
    ownerId: _ownerId,
    createdAt: _tsCreate,
    updatedAt: _tsUpdate,
    createdAtIso,
    ...rest
  } = docData;

  return {
    ...(rest as unknown as DrawingObject),
    id: String(docData.id || ''),
    createdAt: typeof createdAtIso === 'string' ? createdAtIso : new Date().toISOString(),
  };
}

export function sanitizePositionForCloud(pos: PortfolioPosition, ownerId: string): Record<string, unknown> {
  const safeId = sanitizeDocId(pos.id, 'pos');
  const out: Record<string, unknown> = {
    ownerId,
    id: safeId,
    symbol: String(pos.symbol || 'XAUUSD').slice(0, 32),
    side: pos.side === 'SHORT' ? 'SHORT' : 'LONG',
    entryPrice: Number(pos.entryPrice) > 0 ? Number(pos.entryPrice) : 1,
    stopLoss: Number(pos.stopLoss) >= 0 ? Number(pos.stopLoss) : 0,
    takeProfit: Number(pos.takeProfit) >= 0 ? Number(pos.takeProfit) : 0,
    lotSize: Number(pos.lotSize) > 0 ? Number(pos.lotSize) : 0.01,
    status: pos.status === 'CLOSED' ? 'CLOSED' : 'OPEN',
    openedAt: String(pos.openedAt || new Date().toISOString()).slice(0, 64),
  };

  if (typeof pos.closePrice === 'number' && Number.isFinite(pos.closePrice)) {
    out.closePrice = pos.closePrice;
  }
  if (typeof pos.closedAt === 'string' && pos.closedAt.length > 0) {
    out.closedAt = pos.closedAt.slice(0, 64);
  }
  if (typeof pos.notes === 'string' && pos.notes.length > 0) {
    out.notes = pos.notes.slice(0, 1000);
  }

  return out;
}

export function deserializePositionFromCloud(docData: Record<string, unknown>): PortfolioPosition {
  const { ownerId: _ownerId, createdAt: _tsCreate, updatedAt: _tsUpdate, ...rest } = docData;
  return rest as unknown as PortfolioPosition;
}

export function sanitizeChatThreadForCloud(thread: ChatThread, ownerId: string): Record<string, unknown> {
  const safeId = sanitizeDocId(thread.id, 'thread');
  const trimmedMessages = (thread.messages || []).slice(-200).map((m) =>
    stripUndefinedDeep({
      id: String(m.id || ''),
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || '').slice(0, 8000),
      modelUsed: m.modelUsed ? String(m.modelUsed).slice(0, 64) : undefined,
      sources: Array.isArray(m.sources) ? m.sources.slice(0, 10) : undefined,
      // Omit large inline base64 data URIs so Firestore documents stay compact under 1MB
      hasAttachment: Boolean(m.imagePreview) || undefined,
      createdAt: String(m.createdAt || new Date().toISOString()).slice(0, 64),
    })
  );

  return {
    ownerId,
    id: safeId,
    title: String(thread.title || 'New Analysis').slice(0, 120) || 'New Analysis',
    messages: trimmedMessages,
    updatedAtIso: String(thread.updatedAt || new Date().toISOString()).slice(0, 64),
  };
}

export function deserializeChatThreadFromCloud(docData: Record<string, unknown>): ChatThread {
  const { ownerId: _ownerId, createdAt: _tsCreate, updatedAt: _tsUpdate, updatedAtIso, ...rest } = docData;
  return {
    ...(rest as unknown as ChatThread),
    id: String(docData.id || ''),
    updatedAt: typeof updatedAtIso === 'string' ? updatedAtIso : new Date().toISOString(),
  };
}

export function sanitizeActivityForCloud(
  entry: TerminalActivityEntry,
  ownerId: string
): Record<string, unknown> {
  const safeId = sanitizeDocId(entry.id, 'act');
  const validCategories: ActivityCategory[] = ['DRAWING', 'ENTRY', 'CHART', 'ALERT', 'AI'];
  const category = validCategories.includes(entry.category) ? entry.category : 'CHART';
  const out: Record<string, unknown> = {
    ownerId,
    id: safeId,
    category,
    action: String(entry.action || 'Terminal Action').slice(0, 80) || 'Terminal Action',
    detail: String(entry.detail || '').slice(0, 500),
    createdAtIso: String(entry.createdAt || new Date().toISOString()).slice(0, 64),
  };
  if (typeof entry.symbol === 'string' && entry.symbol.length > 0) {
    out.symbol = entry.symbol.slice(0, 32);
  }
  if (typeof entry.timeframe === 'string' && entry.timeframe.length > 0) {
    out.timeframe = entry.timeframe.slice(0, 16);
  }
  if (typeof entry.deviceLabel === 'string' && entry.deviceLabel.length > 0) {
    out.deviceLabel = entry.deviceLabel.slice(0, 80);
  }
  return out;
}

export function deserializeActivityFromCloud(docData: Record<string, unknown>): TerminalActivityEntry {
  const { ownerId: _ownerId, createdAt: _ts, createdAtIso, ...rest } = docData;
  return {
    ...(rest as unknown as TerminalActivityEntry),
    id: String(docData.id || ''),
    createdAt: typeof createdAtIso === 'string' ? createdAtIso : new Date().toISOString(),
  };
}

export function sanitizeMt5BridgeForCloud(
  cfg: Partial<Mt5BridgeConfig> & { keyHash?: string; keySalt?: string },
  verifier?: { keyHash?: string; keySalt?: string; keyHint?: string }
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    enabled: Boolean(cfg.enabled),
    mt5Login: String(cfg.mt5Login || '').slice(0, 32),
    symbolSuffix: String(cfg.symbolSuffix || '').slice(0, 16),
    magicNumber: Number.isFinite(Number(cfg.magicNumber)) ? Math.trunc(Number(cfg.magicNumber)) : 202605,
    slippagePoints: Number.isFinite(Number(cfg.slippagePoints)) ? Math.trunc(Number(cfg.slippagePoints)) : 30,
    executionMode: cfg.executionMode === 'METAAPI_CLOUD' ? 'METAAPI_CLOUD' : 'BRIDGE_EA',
  };
  if (typeof cfg.metaApiAccountId === 'string' && cfg.metaApiAccountId.trim()) {
    out.metaApiAccountId = cfg.metaApiAccountId.trim().slice(0, 80);
  }
  const keyHash = verifier?.keyHash || (typeof cfg.keyHash === 'string' ? cfg.keyHash : '');
  const keySalt = verifier?.keySalt || (typeof cfg.keySalt === 'string' ? cfg.keySalt : '');
  const keyHint = verifier?.keyHint || (keyHash && typeof cfg.keyHint === 'string' ? cfg.keyHint : '');
  if (keyHash && keySalt) {
    out.keyHash = String(keyHash).slice(0, 160);
    out.keySalt = String(keySalt).slice(0, 80);
    if (keyHint) {
      out.keyHint = String(keyHint).slice(0, 24);
    }
  }
  return out;
}

export function sanitizeMt5OrderForCloud(order: Mt5OrderCommand, ownerId: string): Record<string, unknown> {
  const safeId = sanitizeDocId(order.id, 'mt5o');
  const safePosId = sanitizeDocId(order.positionId, 'pos');
  const validActions: Mt5OrderAction[] = ['OPEN', 'MODIFY_SLTP', 'CLOSE'];
  const validStatuses: Mt5OrderStatus[] = ['PENDING', 'SENT', 'EXECUTED', 'FAILED'];
  const out: Record<string, unknown> = {
    ownerId,
    id: safeId,
    positionId: safePosId,
    mt5Login: String(order.mt5Login || '0').slice(0, 32) || '0',
    action: validActions.includes(order.action) ? order.action : 'OPEN',
    symbol: String(order.symbol || 'XAUUSD').slice(0, 32),
    side: order.side === 'SHORT' ? 'SHORT' : 'LONG',
    lotSize: Number(order.lotSize) > 0 ? Number(order.lotSize) : 0.01,
    entryPrice: Number(order.entryPrice) >= 0 ? Number(order.entryPrice) : 0,
    stopLoss: Number(order.stopLoss) >= 0 ? Number(order.stopLoss) : 0,
    takeProfit: Number(order.takeProfit) >= 0 ? Number(order.takeProfit) : 0,
    status: validStatuses.includes(order.status) ? order.status : 'PENDING',
    createdAtIso: String(order.createdAt || new Date().toISOString()).slice(0, 64),
    updatedAtIso: String(order.updatedAt || new Date().toISOString()).slice(0, 64),
  };
  if (typeof order.mt5Ticket === 'number' && Number.isFinite(order.mt5Ticket)) {
    out.mt5Ticket = Math.trunc(order.mt5Ticket);
  }
  if (typeof order.executedPrice === 'number' && Number.isFinite(order.executedPrice)) {
    out.executedPrice = order.executedPrice;
  }
  if (typeof order.brokerMessage === 'string' && order.brokerMessage.trim()) {
    out.brokerMessage = order.brokerMessage.trim().slice(0, 300);
  }
  return out;
}

export function deserializeMt5OrderFromCloud(docData: Record<string, unknown>): Mt5OrderCommand {
  const {
    ownerId: _ownerId,
    createdAt: _tsCreate,
    updatedAt: _tsUpdate,
    createdAtIso,
    updatedAtIso,
    ...rest
  } = docData;
  return {
    ...(rest as unknown as Mt5OrderCommand),
    id: String(docData.id || ''),
    createdAt: typeof createdAtIso === 'string' ? createdAtIso : new Date().toISOString(),
    updatedAt: typeof updatedAtIso === 'string' ? updatedAtIso : new Date().toISOString(),
  };
}

export function diffDrawingsForCloud(prev: DrawingObject[], next: DrawingObject[]): {
  upserts: DrawingObject[];
  deletes: string[];
} {
  const prevMap = new Map(prev.map((d) => [d.id, d]));
  const nextMap = new Map(next.map((d) => [d.id, d]));
  const upserts: DrawingObject[] = [];
  const deletes: string[] = [];

  for (const d of next) {
    const old = prevMap.get(d.id);
    if (!old || JSON.stringify(old) !== JSON.stringify(d)) {
      upserts.push(d);
    }
  }
  for (const d of prev) {
    if (!nextMap.has(d.id)) {
      deletes.push(sanitizeDocId(d.id, 'drw'));
    }
  }
  return { upserts, deletes };
}

export function diffPositionsForCloud(prev: PortfolioPosition[], next: PortfolioPosition[]): {
  creates: PortfolioPosition[];
  updates: PortfolioPosition[];
  deletes: string[];
} {
  const prevMap = new Map(prev.map((p) => [p.id, p]));
  const nextMap = new Map(next.map((p) => [p.id, p]));
  const creates: PortfolioPosition[] = [];
  const updates: PortfolioPosition[] = [];
  const deletes: string[] = [];

  for (const p of next) {
    const old = prevMap.get(p.id);
    if (!old) {
      creates.push(p);
    } else if (old.status === 'OPEN' && JSON.stringify(old) !== JSON.stringify(p)) {
      updates.push(p);
    }
  }
  for (const p of prev) {
    if (!nextMap.has(p.id)) {
      deletes.push(sanitizeDocId(p.id, 'pos'));
    }
  }
  return { creates, updates, deletes };
}

export function mergeDrawingsPreferCloud(
  cloudDrawings: DrawingObject[],
  guestDrawings: DrawingObject[],
  isExistingCloudAccount: boolean
): { merged: DrawingObject[]; guestToUpload: DrawingObject[] } {
  if (!isExistingCloudAccount) {
    return { merged: guestDrawings, guestToUpload: guestDrawings };
  }
  const cloudIds = new Set(cloudDrawings.map((d) => d.id));
  const guestToUpload = guestDrawings.filter((d) => !cloudIds.has(d.id));
  return {
    merged: [...cloudDrawings, ...guestToUpload],
    guestToUpload,
  };
}

export function mergePositionsPreferCloud(
  cloudPositions: PortfolioPosition[],
  guestPositions: PortfolioPosition[],
  isExistingCloudAccount: boolean
): { merged: PortfolioPosition[]; guestToUpload: PortfolioPosition[] } {
  if (!isExistingCloudAccount) {
    return { merged: guestPositions, guestToUpload: guestPositions };
  }
  const cloudIds = new Set(cloudPositions.map((p) => p.id));
  // Ignore unmodified demo positions when signing into an existing cloud account on another device
  const guestToUpload = guestPositions.filter(
    (p) => !cloudIds.has(p.id) && !p.id.startsWith('pos_demo_')
  );
  const merged = [...guestToUpload, ...cloudPositions].sort((a, b) =>
    b.openedAt.localeCompare(a.openedAt)
  );
  return { merged, guestToUpload };
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Terminal';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android Mobile';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Device';
  if (/Mac OS X/i.test(ua)) return 'macOS Desktop';
  if (/Windows/i.test(ua)) return 'Windows Desktop';
  if (/Linux/i.test(ua)) return 'Linux Desktop';
  return 'Web Browser';
}
