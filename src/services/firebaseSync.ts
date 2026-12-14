import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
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

export function getFirebaseServices(): FirebaseConfigState {
  if (cached) return cached;
  if (!isFirebaseConfigured) {
    cached = { configured: false, app: null, auth: null, db: null };
    return cached;
  }

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
  cached = { configured: true, app, auth, db };
  return cached;
}

export async function signInWithGoogle(): Promise<User | null> {
  const { auth } = getFirebaseServices();
  if (!auth) return null;
  const provider = new GoogleAuthProvider();
  const res = await signInWithPopup(auth, provider);
  return res.user;
}

export async function signOutGoogle(): Promise<void> {
  const { auth } = getFirebaseServices();
  if (!auth) return;
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): Unsubscribe {
  const { auth } = getFirebaseServices();
  if (!auth) return () => {};
  return onAuthStateChanged(auth, cb);
}

export async function pushSaveToCloud(uid: string, save: SaveData): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  const ref = doc(db, 'users', uid, 'petSave', 'v1');
  await setDoc(ref, save, { merge: false });
}

export async function pullSaveFromCloud(uid: string): Promise<SaveData | null> {
  const { db } = getFirebaseServices();
  if (!db) return null;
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
  const { db } = getFirebaseServices();
  if (!db) return () => {};
  const ref = doc(db, 'users', uid, 'petSave', 'v1');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onRemoteSave(snap.data() as SaveData);
      }
    },
    (err) => onError(err),
  );
}
