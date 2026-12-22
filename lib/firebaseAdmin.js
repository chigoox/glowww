import admin from 'firebase-admin';
import { firebaseConfig, localFirebase } from './firebaseConfig.js';

// Initialize Admin SDK once, with safe fallbacks for local/dev
if (!admin.apps?.length) {
  const hasCert = !!(
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  );
  const { projectId, storageBucket } = firebaseConfig;
  try {
    if (localFirebase) {
      admin.initializeApp({ projectId, storageBucket });
    // Option 1: Base64-encoded service account JSON
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
      const decoded = Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8');
      const json = JSON.parse(decoded);
      admin.initializeApp({
        credential: admin.credential.cert(json),
        storageBucket,
      });
    // Option 2: Individual env vars (PEM in FIREBASE_PRIVATE_KEY)
    } else if (hasCert) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
        }),
        storageBucket,
      });
    // Option 3: ADC via GOOGLE_APPLICATION_CREDENTIALS
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
        storageBucket,
      });
    }
  } catch (e) {
    // Intentionally swallow to avoid crashing import in dev; callers should check for null exports
  }
}

let adminDb = null;
let adminAuth = null;
let adminStorage = null;
try {
  if (admin.apps?.length) {
    adminDb = admin.firestore();
    adminAuth = admin.auth();
    try {
      adminStorage = admin.storage();
    } catch {}
  }
} catch {}

// Provide a 'db' alias for convenience (some modules import { db })
const db = adminDb;
// Provide an 'auth' alias for convenience (some modules import { auth })
const auth = adminAuth;

export { adminDb, adminAuth, adminStorage, db, auth };
