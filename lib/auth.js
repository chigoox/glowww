import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCustomToken,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile
} from 'firebase/auth';
import { doc, setDoc, getDoc } from '@/lib/firestoreDebug';
import { askServer } from '@/lib/authFetch';
import { auth, googleProvider, db } from './firebase';

// The server makes the account record; see lib/accounts.js.
const openAccount = (details) => askServer('POST', '/api/account', details);

// Makes sure whoever just signed in has a finished account.
async function finishAccount(user) {
  if (!(await getUserData(user.uid))?.username) await openAccount({});
  return user;
}

// Create user with email and password
export const createUser = async (email, password, username, fullName, phone = '') => {
  if (await checkUsernameExists(username)) throw new Error('Username already exists');
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  try {
    await updateProfile(user, { displayName: fullName || username });
    await openAccount({ username, fullName, phone });
  } catch (error) {
    // Without this the email would count as used, and trying again would fail.
    await user.delete().catch(() => {});
    throw error;
  }
  return user;
};

// Sign in with email and password
export const signInWithEmail = async (email, password) =>
  finishAccount((await signInWithEmailAndPassword(auth, email, password)).user);

// Sign in with username and password. The server checks both, so the browser
// never sees the email address behind a username.
export const signInWithUsername = async (username, password) => {
  const { token } = await askServer('POST', '/api/account/sign-in', { username, password });
  return (await signInWithCustomToken(auth, token)).user;
};

// Sign in with Google
export const signInWithGoogle = async () =>
  finishAccount((await signInWithPopup(auth, googleProvider)).user);

// Sign out
export const signOut = async () => {
  try {
    await firebaseSignOut(auth);
  } catch (error) {
    throw error;
  }
};

// Is this username taken? A name nobody may have is refused when it is saved.
export const checkUsernameExists = async (username) => {
  const { reason } = await askServer('GET', `/api/account/username?name=${encodeURIComponent(username)}`);
  return reason === 'taken';
};

export const changeUsername = async (username) => (await askServer('PATCH', '/api/account', { username })).username;

// Get user data
export const getUserData = async (uid) => {
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (userDoc.exists()) {
      return userDoc.data();
    }
    return null;
  } catch (error) {
    console.error('Error getting user data:', error);
    return null;
  }
};

// Update user data
export const updateUserData = async (uid, data) => {
  try {
    const userRef = doc(db, 'users', uid);
    await setDoc(userRef, data, { merge: true });
    return true;
  } catch (error) {
    console.error('Error updating user data:', error);
    return false;
  }
};

// Update user editor settings
export const updateUserEditorSettings = async (uid, editorSettings) => {
  try {
    const userRef = doc(db, 'users', uid);
    await setDoc(userRef, { 
      editorSettings,
      editorSettingsUpdatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (error) {
    console.error('Error updating editor settings:', error);
    return false;
  }
};

// Get user editor settings
export const getUserEditorSettings = async (uid) => {
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (userDoc.exists()) {
      const userData = userDoc.data();
      return userData.editorSettings || null;
    }
    return null;
  } catch (error) {
    console.error('Error getting editor settings:', error);
    return null;
  }
};

// Client-safe admin check (does not use Firebase Admin)
export const isAdmin = async (uid) => {
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (userDoc.exists()) {
      const userData = userDoc.data();
      return userData.subscriptionTier === 'admin' || userData.isAdmin === true;
    }
    return false;
  } catch (error) {
    console.error('Error checking admin status:', error);
    return false;
  }
};

// Client-safe stub functions (actual server functions are in serverAuth.js)
export const verifyAuth = () => {
  console.warn('verifyAuth should only be called from server-side code. Use serverAuth.js instead.');
  return { success: false, error: 'Client-side call not allowed' };
};

export const verifyIdToken = () => {
  console.warn('verifyIdToken should only be called from server-side code. Use serverAuth.js instead.');
  return { success: false, error: 'Client-side call not allowed' };
};
