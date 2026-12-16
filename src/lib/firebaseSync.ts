import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from './firebaseAuth';
import {
  deserializeActivityFromCloud,
  deserializeChatThreadFromCloud,
  deserializeDrawingFromCloud,
  deserializeMt5OrderFromCloud,
  deserializePositionFromCloud,
  detectDeviceLabel,
  diffDrawingsForCloud,
  diffPositionsForCloud,
  mergeDrawingsPreferCloud,
  mergePositionsPreferCloud,
  sanitizeActivityForCloud,
  sanitizeChatThreadForCloud,
  sanitizeDocId,
  sanitizeDrawingForCloud,
  sanitizeMt5BridgeForCloud,
  sanitizeMt5OrderForCloud,
  sanitizePositionForCloud,
  stripUndefinedDeep,
} from './cloudSyncUtils';
import type {
  AppNotification,
  ChartAppearance,
  ChatThread,
  DrawingObject,
  DrawingToolbarPrefs,
  Mt5BridgeConfig,
  Mt5CloudVerifier,
  Mt5OrderCommand,
  PortfolioPosition,
  SavedChartLayout,
  SubscriptionTier,
  TerminalActivityEntry,
  TerminalAlert,
  Watchlist,
} from '../types/terminal';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface CloudWorkspaceSnapshot {
  profile: {
    email: string;
    name: string;
    avatarUrl?: string;
    tier: SubscriptionTier;
    timezone: string;
  };
  activeSymbol: string;
  drawingPrefs: DrawingToolbarPrefs;
  chartAppearance: ChartAppearance;
  notificationSettings: {
    browserEnabled: boolean;
    emailEnabled: boolean;
    emailAddress: string;
    telegramEnabled: boolean;
    telegramChatId: string;
  };
  layouts: SavedChartLayout[];
  watchlists: Watchlist[];
  alerts: TerminalAlert[];
  notifications: AppNotification[];
  mt5Bridge?: Partial<Mt5BridgeConfig> & Partial<Mt5CloudVerifier>;
}

const cloudSyncedDrawingIds = new Set<string>();
const cloudSyncedPositionIds = new Set<string>();
const cloudSyncedThreadIds = new Set<string>();
const cloudSyncedMt5OrderIds = new Set<string>();

export function resetCloudSyncTrackers() {
  cloudSyncedDrawingIds.clear();
  cloudSyncedPositionIds.clear();
  cloudSyncedThreadIds.clear();
  cloudSyncedMt5OrderIds.clear();
}

function buildSanitizedRootPayload(uid: string, state: CloudWorkspaceSnapshot) {
  const root: Record<string, unknown> = {
    uid,
    email: String(state.profile.email || '').slice(0, 200),
    name: String(state.profile.name || 'Trader').slice(0, 100),
    tier: state.profile.tier,
    timezone: String(state.profile.timezone || 'Asia/Jakarta').slice(0, 64),
    activeSymbol: String(state.activeSymbol || 'XAUUSD').slice(0, 32),
    favoriteTools: state.drawingPrefs.favoriteTools.slice(0, 40),
    magnetMode: state.drawingPrefs.magnetMode,
    stayInDrawingMode: Boolean(state.drawingPrefs.stayInDrawingMode),
    drawingsLocked: Boolean(state.drawingPrefs.drawingsLocked),
    drawingsHidden: Boolean(state.drawingPrefs.drawingsHidden),
    showFavoritesBar: Boolean(state.drawingPrefs.showFavoritesBar),
    chartAppearance: stripUndefinedDeep(state.chartAppearance),
    notificationSettings: stripUndefinedDeep(state.notificationSettings),
    layouts: stripUndefinedDeep(state.layouts.slice(0, 25)),
    watchlists: stripUndefinedDeep(state.watchlists.slice(0, 50)),
    alerts: stripUndefinedDeep(state.alerts.slice(0, 100)),
    notifications: stripUndefinedDeep(state.notifications.slice(0, 50)),
  };
  if (state.profile.avatarUrl) {
    root.avatarUrl = state.profile.avatarUrl.slice(0, 500);
  }
  if (state.mt5Bridge) {
    root.mt5Bridge = sanitizeMt5BridgeForCloud(state.mt5Bridge);
  }
  return root;
}

function parseRootDoc(
  data: Record<string, unknown>,
  fallback: CloudWorkspaceSnapshot
): CloudWorkspaceSnapshot {
  return {
    profile: {
      email: typeof data.email === 'string' ? data.email : fallback.profile.email,
      name: typeof data.name === 'string' ? data.name : fallback.profile.name,
      avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : fallback.profile.avatarUrl,
      tier:
        data.tier === 'FREE' || data.tier === 'PRO' || data.tier === 'INSTITUTIONAL'
          ? data.tier
          : fallback.profile.tier,
      timezone: typeof data.timezone === 'string' ? data.timezone : fallback.profile.timezone,
    },
    activeSymbol: typeof data.activeSymbol === 'string' ? data.activeSymbol : fallback.activeSymbol,
    drawingPrefs: {
      favoriteTools: Array.isArray(data.favoriteTools)
        ? (data.favoriteTools as DrawingToolbarPrefs['favoriteTools'])
        : fallback.drawingPrefs.favoriteTools,
      magnetMode:
        data.magnetMode === 'off' || data.magnetMode === 'weak' || data.magnetMode === 'strong'
          ? data.magnetMode
          : fallback.drawingPrefs.magnetMode,
      stayInDrawingMode:
        typeof data.stayInDrawingMode === 'boolean'
          ? data.stayInDrawingMode
          : fallback.drawingPrefs.stayInDrawingMode,
      drawingsLocked:
        typeof data.drawingsLocked === 'boolean'
          ? data.drawingsLocked
          : fallback.drawingPrefs.drawingsLocked,
      drawingsHidden:
        typeof data.drawingsHidden === 'boolean'
          ? data.drawingsHidden
          : fallback.drawingPrefs.drawingsHidden,
      showFavoritesBar:
        typeof data.showFavoritesBar === 'boolean'
          ? data.showFavoritesBar
          : fallback.drawingPrefs.showFavoritesBar,
    },
    chartAppearance:
      data.chartAppearance && typeof data.chartAppearance === 'object'
        ? (data.chartAppearance as ChartAppearance)
        : fallback.chartAppearance,
    notificationSettings:
      data.notificationSettings && typeof data.notificationSettings === 'object'
        ? (data.notificationSettings as CloudWorkspaceSnapshot['notificationSettings'])
        : fallback.notificationSettings,
    layouts: Array.isArray(data.layouts) && data.layouts.length > 0
      ? (data.layouts as SavedChartLayout[])
      : fallback.layouts,
    watchlists: Array.isArray(data.watchlists)
      ? (data.watchlists as Watchlist[])
      : fallback.watchlists,
    alerts: Array.isArray(data.alerts) ? (data.alerts as TerminalAlert[]) : fallback.alerts,
    notifications: Array.isArray(data.notifications)
      ? (data.notifications as AppNotification[])
      : fallback.notifications,
    mt5Bridge:
      data.mt5Bridge && typeof data.mt5Bridge === 'object'
        ? (data.mt5Bridge as Partial<Mt5BridgeConfig> & Partial<Mt5CloudVerifier>)
        : fallback.mt5Bridge,
  };
}

export async function bootstrapCloudWorkspace(
  uid: string,
  localState: CloudWorkspaceSnapshot,
  localDrawings: DrawingObject[],
  localPositions: PortfolioPosition[],
  localThreads: ChatThread[]
): Promise<{
  workspace: CloudWorkspaceSnapshot;
  drawings: DrawingObject[];
  positions: PortfolioPosition[];
  chatThreads: ChatThread[];
  activityHistory: TerminalActivityEntry[];
  mt5Orders: Mt5OrderCommand[];
  isNewCloudAccount: boolean;
}> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Google authentication session is not ready.');
  }

  const rootPath = `users/${uid}`;
  const drawingsPath = `users/${uid}/drawings`;
  const positionsPath = `users/${uid}/positions`;
  const threadsPath = `users/${uid}/chatThreads`;
  const activityPath = `users/${uid}/activityHistory`;

  let rootSnap;
  try {
    rootSnap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, rootPath);
  }

  const isExisting = Boolean(rootSnap?.exists());
  let workspace = localState;

  if (!isExisting) {
    try {
      await setDoc(doc(db, 'users', uid), {
        ...buildSanitizedRootPayload(uid, localState),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, rootPath);
    }
  } else {
    workspace = parseRootDoc(rootSnap!.data() as Record<string, unknown>, localState);
    // Keep email/avatarUrl refreshed without clobbering user workspace settings
    try {
      const profileRefresh: Record<string, unknown> = {
        email: String(localState.profile.email || workspace.profile.email).slice(0, 200),
        updatedAt: serverTimestamp(),
      };
      if (localState.profile.avatarUrl) {
        profileRefresh.avatarUrl = localState.profile.avatarUrl.slice(0, 500);
      }
      await updateDoc(doc(db, 'users', uid), profileRefresh);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, rootPath);
    }
  }

  // Load subcollections in parallel
  let cloudDrawings: DrawingObject[] = [];
  let cloudPositions: PortfolioPosition[] = [];
  let cloudThreads: ChatThread[] = [];
  let cloudActivities: TerminalActivityEntry[] = [];
  let cloudMt5Orders: Mt5OrderCommand[] = [];

  try {
    const [dSnap, pSnap, tSnap, aSnap, mSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', uid, 'drawings'), where('ownerId', '==', uid), limit(500))),
      getDocs(query(collection(db, 'users', uid, 'positions'), where('ownerId', '==', uid), limit(500))),
      getDocs(query(collection(db, 'users', uid, 'chatThreads'), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'users', uid, 'activityHistory'), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, 'users', uid, 'mt5Orders'), where('ownerId', '==', uid), limit(100))),
    ]);

    cloudSyncedDrawingIds.clear();
    cloudDrawings = dSnap.docs
      .map((d) => {
        cloudSyncedDrawingIds.add(d.id);
        return deserializeDrawingFromCloud(d.data());
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    cloudSyncedPositionIds.clear();
    cloudPositions = pSnap.docs
      .map((d) => {
        cloudSyncedPositionIds.add(d.id);
        return deserializePositionFromCloud(d.data());
      })
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt));

    cloudSyncedThreadIds.clear();
    cloudThreads = tSnap.docs
      .map((d) => {
        cloudSyncedThreadIds.add(d.id);
        return deserializeChatThreadFromCloud(d.data());
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    cloudActivities = aSnap.docs
      .map((d) => deserializeActivityFromCloud(d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    cloudSyncedMt5OrderIds.clear();
    cloudMt5Orders = mSnap.docs
      .map((d) => {
        cloudSyncedMt5OrderIds.add(d.id);
        return deserializeMt5OrderFromCloud(d.data());
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, drawingsPath);
  }

  // Merge guest items cleanly (upload unsaved drawings & real entries, ignore demo defaults on existing accounts)
  const mergedDrawingsRes = mergeDrawingsPreferCloud(cloudDrawings, localDrawings, isExisting);
  const mergedPositionsRes = mergePositionsPreferCloud(cloudPositions, localPositions, isExisting);

  const cloudThreadIdSet = new Set(cloudThreads.map((t) => t.id));
  const threadsToUpload = isExisting
    ? localThreads.filter((t) => !cloudThreadIdSet.has(t.id) && t.messages.length > 0)
    : localThreads;
  const mergedThreads = [...cloudThreads, ...threadsToUpload].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );

  // Batch upload any initial/guest records
  if (
    mergedDrawingsRes.guestToUpload.length > 0 ||
    mergedPositionsRes.guestToUpload.length > 0 ||
    threadsToUpload.length > 0
  ) {
    try {
      const batch = writeBatch(db);
      for (const drw of mergedDrawingsRes.guestToUpload) {
        const safeId = sanitizeDocId(drw.id, 'drw');
        batch.set(doc(db, 'users', uid, 'drawings', safeId), {
          ...sanitizeDrawingForCloud(drw, uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        cloudSyncedDrawingIds.add(safeId);
      }
      for (const pos of mergedPositionsRes.guestToUpload) {
        const safeId = sanitizeDocId(pos.id, 'pos');
        batch.set(doc(db, 'users', uid, 'positions', safeId), {
          ...sanitizePositionForCloud(pos, uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        cloudSyncedPositionIds.add(safeId);
      }
      for (const thread of threadsToUpload) {
        const safeId = sanitizeDocId(thread.id, 'thread');
        batch.set(doc(db, 'users', uid, 'chatThreads', safeId), {
          ...sanitizeChatThreadForCloud(thread, uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        cloudSyncedThreadIds.add(safeId);
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${drawingsPath} / ${positionsPath} / ${threadsPath}`);
    }
  }

  return {
    workspace,
    drawings: mergedDrawingsRes.merged,
    positions: mergedPositionsRes.merged,
    chatThreads: mergedThreads,
    activityHistory: cloudActivities,
    mt5Orders: cloudMt5Orders,
    isNewCloudAccount: !isExisting,
  };
}

export interface CloudSubscriptionsCallbacks {
  fallbackWorkspace: CloudWorkspaceSnapshot;
  onWorkspace: (ws: CloudWorkspaceSnapshot) => void;
  onDrawings: (drawings: DrawingObject[]) => void;
  onPositions: (positions: PortfolioPosition[]) => void;
  onChatThreads: (threads: ChatThread[]) => void;
  onActivityHistory: (entries: TerminalActivityEntry[]) => void;
  onMt5Orders?: (orders: Mt5OrderCommand[]) => void;
  onError: (message: string) => void;
}

export function subscribeUserCloudWorkspace(
  uid: string,
  callbacks: CloudSubscriptionsCallbacks
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        callbacks.onWorkspace(
          parseRootDoc(snap.data() as Record<string, unknown>, callbacks.fallbackWorkspace)
        );
      },
      (err) => {
        callbacks.onError(err.message);
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'drawings'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        cloudSyncedDrawingIds.clear();
        const items = snap.docs
          .map((d) => {
            cloudSyncedDrawingIds.add(d.id);
            return deserializeDrawingFromCloud(d.data());
          })
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        callbacks.onDrawings(items);
      },
      (err) => {
        callbacks.onError(err.message);
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/drawings`);
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'positions'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        cloudSyncedPositionIds.clear();
        const items = snap.docs
          .map((d) => {
            cloudSyncedPositionIds.add(d.id);
            return deserializePositionFromCloud(d.data());
          })
          .sort((a, b) => b.openedAt.localeCompare(a.openedAt));
        callbacks.onPositions(items);
      },
      (err) => {
        callbacks.onError(err.message);
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/positions`);
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'chatThreads'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        cloudSyncedThreadIds.clear();
        const items = snap.docs
          .map((d) => {
            cloudSyncedThreadIds.add(d.id);
            return deserializeChatThreadFromCloud(d.data());
          })
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        callbacks.onChatThreads(items);
      },
      (err) => {
        callbacks.onError(err.message);
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/chatThreads`);
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'activityHistory'), where('ownerId', '==', uid), limit(300)),
      (snap) => {
        const items = snap.docs
          .map((d) => deserializeActivityFromCloud(d.data()))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onActivityHistory(items);
      },
      (err) => {
        callbacks.onError(err.message);
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/activityHistory`);
      }
    )
  );

  if (callbacks.onMt5Orders) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'mt5Orders'), where('ownerId', '==', uid), limit(100)),
        (snap) => {
          cloudSyncedMt5OrderIds.clear();
          const items = snap.docs
            .map((d) => {
              cloudSyncedMt5OrderIds.add(d.id);
              return deserializeMt5OrderFromCloud(d.data());
            })
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          callbacks.onMt5Orders?.(items);
        },
        (err) => {
          callbacks.onError(err.message);
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/mt5Orders`);
        }
      )
    );
  }

  return () => {
    for (const u of unsubs) u();
  };
}

export async function syncWorkspacePatchToCloud(
  uid: string,
  patch: Record<string, unknown>
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...stripUndefinedDeep(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDrawingsDiffToCloud(
  uid: string,
  prev: DrawingObject[],
  next: DrawingObject[]
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const { upserts, deletes } = diffDrawingsForCloud(prev, next);
  if (upserts.length === 0 && deletes.length === 0) return;

  const path = `users/${uid}/drawings`;
  try {
    const batch = writeBatch(db);
    for (const drw of upserts) {
      const safeId = sanitizeDocId(drw.id, 'drw');
      const ref = doc(db, 'users', uid, 'drawings', safeId);
      const sanitized = sanitizeDrawingForCloud(drw, uid);
      if (cloudSyncedDrawingIds.has(safeId)) {
        const { ownerId: _o, id: _i, createdAtIso: _c, ...mutableFields } = sanitized;
        batch.update(ref, {
          ...mutableFields,
          updatedAt: serverTimestamp(),
        });
      } else {
        cloudSyncedDrawingIds.add(safeId);
        batch.set(ref, {
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    for (const id of deletes) {
      cloudSyncedDrawingIds.delete(id);
      batch.delete(doc(db, 'users', uid, 'drawings', id));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncPositionsDiffToCloud(
  uid: string,
  prev: PortfolioPosition[],
  next: PortfolioPosition[]
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const { creates, updates, deletes } = diffPositionsForCloud(prev, next);
  if (creates.length === 0 && updates.length === 0 && deletes.length === 0) return;

  const path = `users/${uid}/positions`;
  try {
    const batch = writeBatch(db);
    for (const pos of creates) {
      const safeId = sanitizeDocId(pos.id, 'pos');
      cloudSyncedPositionIds.add(safeId);
      batch.set(doc(db, 'users', uid, 'positions', safeId), {
        ...sanitizePositionForCloud(pos, uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const pos of updates) {
      const safeId = sanitizeDocId(pos.id, 'pos');
      const ref = doc(db, 'users', uid, 'positions', safeId);
      if (cloudSyncedPositionIds.has(safeId)) {
        if (pos.status === 'CLOSED') {
          batch.update(ref, {
            status: 'CLOSED',
            closePrice: pos.closePrice ?? pos.entryPrice,
            closedAt: pos.closedAt || new Date().toISOString(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const updateFields: Record<string, unknown> = {
            stopLoss: pos.stopLoss,
            takeProfit: pos.takeProfit,
            lotSize: pos.lotSize,
            updatedAt: serverTimestamp(),
          };
          if (typeof pos.notes === 'string') {
            updateFields.notes = pos.notes.slice(0, 1000);
          }
          batch.update(ref, updateFields);
        }
      } else {
        cloudSyncedPositionIds.add(safeId);
        batch.set(ref, {
          ...sanitizePositionForCloud(pos, uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    for (const id of deletes) {
      cloudSyncedPositionIds.delete(id);
      batch.delete(doc(db, 'users', uid, 'positions', id));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncChatThreadToCloud(uid: string, thread: ChatThread): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = sanitizeDocId(thread.id, 'thread');
  const path = `users/${uid}/chatThreads/${safeId}`;
  const payload = sanitizeChatThreadForCloud(thread, uid);
  try {
    const ref = doc(db, 'users', uid, 'chatThreads', safeId);
    if (cloudSyncedThreadIds.has(safeId)) {
      await updateDoc(ref, {
        title: payload.title,
        messages: payload.messages,
        updatedAtIso: payload.updatedAtIso,
        updatedAt: serverTimestamp(),
      });
    } else {
      cloudSyncedThreadIds.add(safeId);
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function logActivityToCloud(
  uid: string,
  entry: Omit<TerminalActivityEntry, 'id' | 'createdAt' | 'deviceLabel'>
): Promise<TerminalActivityEntry> {
  const fullEntry: TerminalActivityEntry = {
    ...entry,
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    deviceLabel: detectDeviceLabel(),
    createdAt: new Date().toISOString(),
  };
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    return fullEntry;
  }
  const path = `users/${uid}/activityHistory/${fullEntry.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'activityHistory', fullEntry.id), {
      ...sanitizeActivityForCloud(fullEntry, uid),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
  return fullEntry;
}

export async function deleteActivityEntryFromCloud(uid: string, entryId: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = sanitizeDocId(entryId, 'act');
  const path = `users/${uid}/activityHistory/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'activityHistory', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncMt5OrderToCloud(uid: string, order: Mt5OrderCommand): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = sanitizeDocId(order.id, 'mt5o');
  const path = `users/${uid}/mt5Orders/${safeId}`;
  const sanitized = sanitizeMt5OrderForCloud(order, uid);
  try {
    const ref = doc(db, 'users', uid, 'mt5Orders', safeId);
    if (cloudSyncedMt5OrderIds.has(safeId)) {
      const updatePatch: Record<string, unknown> = {
        status: sanitized.status,
        updatedAtIso: sanitized.updatedAtIso,
        updatedAt: serverTimestamp(),
      };
      if (sanitized.mt5Ticket !== undefined) updatePatch.mt5Ticket = sanitized.mt5Ticket;
      if (sanitized.executedPrice !== undefined) updatePatch.executedPrice = sanitized.executedPrice;
      if (sanitized.brokerMessage !== undefined) updatePatch.brokerMessage = sanitized.brokerMessage;
      await updateDoc(ref, updatePatch);
    } else {
      cloudSyncedMt5OrderIds.add(safeId);
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
