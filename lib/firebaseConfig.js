// `npm run dev:local` runs the app against an empty copy of Firebase on this
// machine. Project ids that start with "demo-" can never reach a real project.
const LOCAL = process.env.NEXT_PUBLIC_FIREBASE_LOCAL === '1';

// Ports are set in firebase.json.
export const localFirebase = LOCAL ? { auth: 'http://127.0.0.1:9099', firestore: ['127.0.0.1', 8181], storage: ['127.0.0.1', 9191] } : null;

// The web app's Firebase settings. These are public: every visitor's browser gets them.
export const firebaseConfig = LOCAL ? {
  apiKey: "demo",
  authDomain: "demo-glowww.firebaseapp.com",
  projectId: "demo-glowww",
  storageBucket: "demo-glowww.appspot.com"
} : {
  apiKey: "AIzaSyDf9TJ6HoeOeDyjCZJRBZhQupK5rCQiYA0",
  authDomain: "glow-editor.firebaseapp.com",
  projectId: "glow-editor",
  storageBucket: "glow-editor.firebasestorage.app",
  messagingSenderId: "288657872874",
  appId: "1:288657872874:web:20be5cb6e8b1dc1d480493",
  measurementId: "G-H0J75D49B9"
};

const identityToolkit = LOCAL ? `${localFirebase.auth}/identitytoolkit.googleapis.com` : 'https://identitytoolkit.googleapis.com';
export const passwordCheckUrl = `${identityToolkit}/v1/accounts:signInWithPassword?key=${firebaseConfig.apiKey}`;
