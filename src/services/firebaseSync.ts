import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore, Unsubscribe } from 'firebase/firestore';
import type {
  GuestbookEntry,
  HouseVisitStats,
  LiveVisitorPresence,
  PublicHouseSnapshot,
  SaveData,
} from '../data/types';
import { computeNextHouseVisitStats } from '../engine/social';

export interface FirebaseConfigState {
  configured: boolean;
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
}

const env = import.meta.env;
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

let cached: FirebaseConfigState | null = null;
let initPromise: Promise<FirebaseConfigState> | null = null;

export async function getFirebaseServicesAsync(): Promise<FirebaseConfigState> {
  if (cached) return cached;
  if (!isFirebaseConfigured) {
    cached = { configured: false, app: null, auth: null, db: null };
    return cached;
  }
  if (!initPromise) {
    initPromise = (async () => {
      const [{ initializeApp }, { getAuth }, firestoreMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
      ]);
      const app = initializeApp(firebaseConfig);
      const auth = getAuth(app);
      const db = firestoreMod.initializeFirestore(app, {
        localCache: firestoreMod.persistentLocalCache({
          tabManager: firestoreMod.persistentMultipleTabManager(),
        }),
      });
      cached = { configured: true, app, auth, db };
      return cached;
    })();
  }
  return initPromise;
}

export async function signInWithGoogle(): Promise<User | null> {
  const { auth } = await getFirebaseServicesAsync();
  if (!auth) return null;
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  const provider = new GoogleAuthProvider();
  const res = await signInWithPopup(auth, provider);
  return res.user;
}

export async function signOutGoogle(): Promise<void> {
  const { auth } = await getFirebaseServicesAsync();
  if (!auth) return;
  const { signOut } = await import('firebase/auth');
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): Unsubscribe {
  if (!isFirebaseConfigured) return () => {};
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void (async () => {
    const [{ onAuthStateChanged }, { auth }] = await Promise.all([
      import('firebase/auth'),
      getFirebaseServicesAsync(),
    ]);
    if (cancelled || !auth) return;
    innerUnsub = onAuthStateChanged(auth, cb);
  })();

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function pushSaveToCloud(uid: string, save: SaveData): Promise<void> {
  const { db } = await getFirebaseServicesAsync();
  if (!db) return;
  const { doc, setDoc } = await import('firebase/firestore');
  const ref = doc(db, 'users', uid, 'petSave', 'v1');
  await setDoc(ref, stripUndefined(save), { merge: false });
}

export async function pullSaveFromCloud(uid: string): Promise<SaveData | null> {
  const { db } = await getFirebaseServicesAsync();
  if (!db) return null;
  const { doc, getDoc, getDocFromServer } = await import('firebase/firestore');
  const ref = doc(db, 'users', uid, 'petSave', 'v1');
  try {
    const snap = await getDocFromServer(ref);
    if (!snap.exists()) return null;
    return snap.data() as SaveData;
  } catch {
    // Fallback to default cache/server read when offline or server unreachable
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as SaveData;
  }
}

export interface CloudSnapshotMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export function subscribeCloudSave(
  uid: string,
  onRemoteSave: (remote: SaveData, meta: CloudSnapshotMeta) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  if (!isFirebaseConfigured) return () => {};
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void (async () => {
    const [{ doc, onSnapshot }, { db }] = await Promise.all([
      import('firebase/firestore'),
      getFirebaseServicesAsync(),
    ]);
    if (cancelled || !db) return;
    const ref = doc(db, 'users', uid, 'petSave', 'v1');
    innerUnsub = onSnapshot(
      ref,
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.exists()) {
          onRemoteSave(snap.data() as SaveData, {
            fromCache: snap.metadata.fromCache,
            hasPendingWrites: snap.metadata.hasPendingWrites,
          });
        }
      },
      (err) => onError(err),
    );
  })();

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function publishPublicHouse(
  snapshot: PublicHouseSnapshot,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { db } = await getFirebaseServicesAsync();
    if (!db) return { ok: false, error: '尚未啟用雲端服務' };
    const { doc, setDoc } = await import('firebase/firestore');
    const code = snapshot.houseCode.toUpperCase();
    const ref = doc(db, 'publicRooms', code);
    await setDoc(ref, stripUndefined({ ...snapshot, houseCode: code }), { merge: false });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '發布公開小屋失敗',
    };
  }
}

export async function deletePublicHouse(
  houseCode: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { db } = await getFirebaseServicesAsync();
    if (!db) return { ok: false, error: '尚未啟用雲端服務' };
    const code = houseCode.trim().toUpperCase();
    if (!code) return { ok: true };
    const { deleteDoc, doc } = await import('firebase/firestore');
    const ref = doc(db, 'publicRooms', code);
    await deleteDoc(ref);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '移除公開小屋失敗',
    };
  }
}

export async function fetchPublicHouseByCode(
  houseCode: string,
): Promise<PublicHouseSnapshot | null> {
  try {
    const { db } = await getFirebaseServicesAsync();
    if (!db) return null;
    const { doc, getDoc } = await import('firebase/firestore');
    const ref = doc(db, 'publicRooms', houseCode.trim().toUpperCase());
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as PublicHouseSnapshot;
  } catch {
    return null;
  }
}

export async function listRecentPublicHouses(
  excludeCode?: string,
  maxCount = 12,
): Promise<{ houses: PublicHouseSnapshot[]; error?: string }> {
  try {
    const { db } = await getFirebaseServicesAsync();
    if (!db) return { houses: [] };
    const { collection, getDocs, limit, orderBy, query } = await import(
      'firebase/firestore'
    );
    const q = query(
      collection(db, 'publicRooms'),
      orderBy('updatedAt', 'desc'),
      limit(maxCount),
    );
    const snap = await getDocs(q);
    const upperExclude = excludeCode?.toUpperCase();
    const houses: PublicHouseSnapshot[] = [];
    snap.forEach((d) => {
      const data = d.data() as PublicHouseSnapshot;
      if (!upperExclude || data.houseCode?.toUpperCase() !== upperExclude) {
        houses.push(data);
      }
    });
    return { houses };
  } catch (err) {
    return {
      houses: [],
      error: err instanceof Error ? err.message : '讀取鄰居廣場失敗',
    };
  }
}

export async function sendGuestbookBlessing(
  targetHouseCode: string,
  entry: GuestbookEntry,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { db } = await getFirebaseServicesAsync();
    if (!db) return { ok: false, error: '尚未啟用雲端服務' };
    const { doc, setDoc } = await import('firebase/firestore');
    const code = targetHouseCode.trim().toUpperCase();
    const ref = doc(db, 'publicRooms', code, 'guestbook', entry.id);
    await setDoc(ref, stripUndefined(entry), { merge: false });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '送出留言失敗',
    };
  }
}

export async function deleteGuestbookEntry(
  houseCode: string,
  entryId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { db } = await getFirebaseServicesAsync();
    if (!db) return { ok: false, error: '尚未啟用雲端服務' };
    const code = houseCode.trim().toUpperCase();
    if (!code || !entryId) return { ok: false, error: '缺少門牌碼或留言編號' };
    const { deleteDoc, doc } = await import('firebase/firestore');
    const ref = doc(db, 'publicRooms', code, 'guestbook', entryId);
    await deleteDoc(ref);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '刪除雲端留言失敗',
    };
  }
}

export async function fetchIncomingGuestbook(
  houseCode: string,
): Promise<{ entries: GuestbookEntry[]; error?: string }> {
  try {
    const { db } = await getFirebaseServicesAsync();
    if (!db) return { entries: [] };
    const { collection, getDocs, getDocsFromServer, limit, orderBy, query } = await import(
      'firebase/firestore'
    );
    const code = houseCode.trim().toUpperCase();
    const q = query(
      collection(db, 'publicRooms', code, 'guestbook'),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    let snap;
    try {
      snap = await getDocsFromServer(q);
    } catch {
      snap = await getDocs(q);
    }
    const entries: GuestbookEntry[] = [];
    snap.forEach((d) => {
      entries.push(d.data() as GuestbookEntry);
    });
    return { entries };
  } catch (err) {
    return {
      entries: [],
      error: err instanceof Error ? err.message : '讀取訪客留言失敗',
    };
  }
}

export function subscribeIncomingGuestbook(
  houseCode: string,
  onEntries: (entries: GuestbookEntry[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !houseCode.trim()) return () => {};
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void (async () => {
    try {
      const [{ collection, limit, onSnapshot, orderBy, query }, { db }] = await Promise.all([
        import('firebase/firestore'),
        getFirebaseServicesAsync(),
      ]);
      if (cancelled || !db) return;
      const code = houseCode.trim().toUpperCase();
      const q = query(
        collection(db, 'publicRooms', code, 'guestbook'),
        orderBy('createdAt', 'desc'),
        limit(30),
      );
      innerUnsub = onSnapshot(
        q,
        (snap) => {
          const entries: GuestbookEntry[] = [];
          snap.forEach((d) => entries.push(d.data() as GuestbookEntry));
          onEntries(entries);
        },
        (err) => onError?.(err),
      );
    } catch (err) {
      if (!cancelled && err instanceof Error) onError?.(err);
    }
  })();

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function upsertLiveVisitor(
  targetHouseCode: string,
  presence: LiveVisitorPresence,
): Promise<void> {
  try {
    const { db } = await getFirebaseServicesAsync();
    if (!db) return;
    const { doc, setDoc } = await import('firebase/firestore');
    const code = targetHouseCode.trim().toUpperCase();
    if (!code) return;
    const ref = doc(db, 'publicRooms', code, 'visitors', presence.id);
    await setDoc(ref, stripUndefined(presence), { merge: false });
  } catch {
    // Best-effort live presence
  }
}

export async function removeLiveVisitor(
  targetHouseCode: string,
  visitorId: string,
): Promise<void> {
  try {
    const { db } = await getFirebaseServicesAsync();
    if (!db) return;
    const { deleteDoc, doc } = await import('firebase/firestore');
    const code = targetHouseCode.trim().toUpperCase();
    if (!code || !visitorId) return;
    const ref = doc(db, 'publicRooms', code, 'visitors', visitorId);
    await deleteDoc(ref);
  } catch {
    // Best-effort cleanup
  }
}

export function subscribeLiveVisitors(
  houseCode: string,
  onVisitors: (visitors: LiveVisitorPresence[]) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !houseCode.trim()) return () => {};
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void (async () => {
    try {
      const [{ collection, onSnapshot }, { db }] = await Promise.all([
        import('firebase/firestore'),
        getFirebaseServicesAsync(),
      ]);
      if (cancelled || !db) return;
      const code = houseCode.trim().toUpperCase();
      const col = collection(db, 'publicRooms', code, 'visitors');
      innerUnsub = onSnapshot(
        col,
        (snap) => {
          const list: LiveVisitorPresence[] = [];
          snap.forEach((d) => {
            const data = d.data() as LiveVisitorPresence;
            if (data && data.id && data.cat) {
              list.push(data);
            }
          });
          list.sort((a, b) => b.enteredAt - a.enteredAt);
          onVisitors(list);
        },
        () => {
          // ignore transient listener error
        },
      );
    } catch {
      // ignore
    }
  })();

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function recordHouseVisit(
  targetHouseCode: string,
): Promise<{ ok: boolean; stats?: HouseVisitStats; error?: string }> {
  try {
    const code = targetHouseCode.trim().toUpperCase();
    if (!code || code === 'NEKO-CARD') {
      return { ok: false, error: '無效的門牌碼' };
    }
    const { db } = await getFirebaseServicesAsync();
    if (!db) return { ok: false, error: '尚未啟用雲端服務' };
    const { doc, runTransaction } = await import('firebase/firestore');
    const ref = doc(db, 'publicRooms', code, 'stats', 'visits');
    const nextStats = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const prev = snap.exists() ? (snap.data() as HouseVisitStats) : null;
      const next = computeNextHouseVisitStats(prev, Date.now());
      tx.set(ref, stripUndefined(next));
      return next;
    });
    return { ok: true, stats: nextStats };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '記錄光臨人次失敗',
    };
  }
}

export function subscribeHouseVisitStats(
  houseCode: string,
  onStats: (stats: HouseVisitStats | null) => void,
): Unsubscribe {
  const code = houseCode.trim().toUpperCase();
  if (!isFirebaseConfigured || !code || code === 'NEKO-CARD') return () => {};
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void (async () => {
    try {
      const [{ doc, onSnapshot }, { db }] = await Promise.all([
        import('firebase/firestore'),
        getFirebaseServicesAsync(),
      ]);
      if (cancelled || !db) return;
      const ref = doc(db, 'publicRooms', code, 'stats', 'visits');
      innerUnsub = onSnapshot(
        ref,
        (snap) => {
          onStats(snap.exists() ? (snap.data() as HouseVisitStats) : null);
        },
        () => {
          // ignore transient listener error
        },
      );
    } catch {
      // ignore
    }
  })();

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function migrateHouseVisitStats(
  fromHouseCode: string,
  toHouseCode: string,
): Promise<void> {
  try {
    const fromCode = fromHouseCode.trim().toUpperCase();
    const toCode = toHouseCode.trim().toUpperCase();
    if (!fromCode || !toCode || fromCode === toCode || toCode === 'NEKO-CARD') return;
    const { db } = await getFirebaseServicesAsync();
    if (!db) return;
    const { doc, getDoc, setDoc } = await import('firebase/firestore');
    const fromRef = doc(db, 'publicRooms', fromCode, 'stats', 'visits');
    const toRef = doc(db, 'publicRooms', toCode, 'stats', 'visits');
    const [fromSnap, toSnap] = await Promise.all([getDoc(fromRef), getDoc(toRef)]);
    if (!fromSnap.exists() || toSnap.exists()) return;
    const data = fromSnap.data() as HouseVisitStats;
    if (!data || typeof data.totalCount !== 'number' || data.totalCount <= 0) return;
    await setDoc(toRef, stripUndefined(data), { merge: false });
  } catch {
    // Best-effort stats migration on doorplate rename
  }
}
