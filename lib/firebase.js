// Firebase configuration and initialization
import { initializeApp, getApps, getApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { firebaseConfig, localFirebase } from './firebaseConfig';

// Initialize (guard against re-init in Next.js dev / hot reload)
const firstLoad = !getApps().length;
const app = firstLoad ? initializeApp(firebaseConfig) : getApp();

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

// Initialize Firebase Storage and get a reference to the service
export const storage = getStorage(app);

if (localFirebase && firstLoad) {
  connectAuthEmulator(auth, localFirebase.auth, { disableWarnings: true });
  connectFirestoreEmulator(db, ...localFirebase.firestore);
  connectStorageEmulator(storage, ...localFirebase.storage);
}

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider();

// Lightweight dev-only diagnostics to help detect multiple module copies causing
// Firestore type mismatches (e.g., Query vs DocumentReference errors when the
// prototype chain differs). Runs once per process.
if (process.env.NODE_ENV !== 'production') {
  try {
    // Dynamic import so tree-shaking in prod is unaffected.
    import('firebase/firestore').then(mod => {
      // Intentionally minimal logging; can be removed after debugging.
      // eslint-disable-next-line no-console
      console.info('[firebase] initialized. apps:', getApps().length, 'firestore keys:', Object.keys(mod).slice(0,6));
    }).catch(()=>{});
  } catch {}
}

export default app;
