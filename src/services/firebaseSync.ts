import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore, Unsubscribe } from 'firebase/firestore';
import type { SaveData } from '../data/types';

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
  await setDoc(ref, save, { merge: false });
}

export async function pullSaveFromCloud(uid: string): Promise<SaveData | null> {
  const { db } = await getFirebaseServicesAsync();
  if (!db) return null;
  const { doc, getDoc } = await import('firebase/firestore');
  const ref = doc(db, 'users', uid, 'petSave', 'v1');
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return snap.data() as SaveData;
}

export function subscribeCloudSave(
  uid: string,
  onRemoteSave: (remote: SaveData) => void,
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
      (snap) => {
        if (snap.exists()) {
          onRemoteSave(snap.data() as SaveData);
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
