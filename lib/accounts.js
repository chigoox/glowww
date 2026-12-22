// Making and changing accounts. Only the server writes a username, an email
// address or a plan, so the browser can't claim someone else's or a paid one.
import { createHash } from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '@/lib/firebaseAdmin';
import { firebaseConfig } from '@/lib/firebaseConfig';
import { rateLimit } from '@/lib/rateLimit';
import { no } from '@/lib/routeGuard';

const RESERVED = new Set(['admin', 'api', 'www', 'mail', 'ftp', 'localhost', 'dashboard', 'editor', 'preview', 'u']);
const MINUTES = 60 * 1000;

const users = () => adminDb.collection('users');
const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const normal = (username) => (typeof username === 'string' ? username.trim().toLowerCase() : '');

// What stops this name being used, or null.
function problemWith(username) {
  if (RESERVED.has(username)) return 'reserved';
  return /^[a-z0-9][a-z0-9_-]{2,29}$/.test(username) ? null : 'invalid';
}

function usable(username) {
  const name = normal(username);
  const problem = problemWith(name);
  if (problem === 'reserved') throw no('USERNAME_INVALID', 'This username is reserved. Please choose another one.');
  if (problem) throw no('USERNAME_INVALID', 'Usernames are 3 to 30 letters, numbers, hyphens or underscores, starting with a letter or number.');
  return name;
}

const holders = (username) => users().where('username', '==', username).limit(2);

// Read inside a transaction, so two people can't take one name at the same moment.
const takenByOther = async (t, username, uid) => (await t.get(holders(username))).docs.some((d) => d.id !== uid);

async function freeNameFor(t, user) {
  const base = (user.email || '').split('@')[0].toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-').replace(/^[-_]+|[-_]+$/g, '').slice(0, 20).padEnd(3, '0');
  for (let attempt = 0; attempt < 5; attempt++) {
    const name = attempt ? `${base}-${Math.floor(1000 + Math.random() * 9000)}` : base;
    if (!problemWith(name) && !(await takenByOther(t, name, user.uid))) return name;
  }
  throw no('USERNAME_TAKEN', 'No free username found. Please try again.');
}

const PROVIDERS = { 'google.com': 'google' };

// Makes the account the first time and fills in what is missing after that.
export async function openAccount(user, wanted = {}) {
  const chosen = wanted.username === undefined ? null : usable(wanted.username);
  const ref = users().doc(user.uid);
  return adminDb.runTransaction(async (t) => {
    const before = (await t.get(ref)).data() || {};
    if (before.username) return before;
    if (chosen && await takenByOther(t, chosen, user.uid)) throw no('USERNAME_TAKEN', 'Username already exists');
    const username = chosen || await freeNameFor(t, user);
    const starting = {
      fullName: text(wanted.fullName, 100) || user.name || username,
      phone: text(wanted.phone, 40),
      createdAt: new Date().toISOString(),
      provider: PROVIDERS[user.provider] || 'email',
      ...(user.picture ? { photoURL: user.picture } : {}),
      subscriptionTier: before.tier || before.subscription?.plan || 'free',
      subscription: { plan: 'free', status: 'active', sitesUsed: 0, maxSites: 1 },
      subscriptionCreated: FieldValue.serverTimestamp(),
      usage: { storageUsed: 0, imageCount: 0, videoCount: 0, sitesCount: 0 }
    };
    const record = { ...starting, ...before, uid: user.uid, email: user.email || '', username };
    t.set(ref, record);
    return record;
  });
}

// Custom domains find their site through the owner's username, so they move too.
export async function changeUsername(uid, wanted) {
  const username = usable(wanted);
  const ref = users().doc(uid);
  await adminDb.runTransaction(async (t) => {
    if (!(await t.get(ref)).exists) throw no('NOT_FOUND', 'Account not found');
    if (await takenByOther(t, username, uid)) throw no('USERNAME_TAKEN', 'Username already exists');
    const domains = await t.get(adminDb.collection('domains').where('userId', '==', uid));
    t.update(ref, { username });
    domains.docs.forEach((d) => t.update(d.ref, { username }));
  });
  return username;
}

export async function usernameStatus(wanted) {
  const username = normal(wanted);
  const reason = problemWith(username) || ((await holders(username).get()).empty ? null : 'taken');
  return reason ? { available: false, reason } : { available: true };
}

export const addressOf = (request) => (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';

// Names and addresses go in as a fingerprint, so the counter holds no personal data.
export async function slowDown(what, who, limit, minutes) {
  const key = createHash('sha256').update(who.join('\n')).digest('hex').slice(0, 32);
  const { error } = await rateLimit({ keyParts: [what, key], limit, windowMs: minutes * MINUTES });
  if (error) throw no('RATE_LIMITED', 'Too many tries. Please wait a few minutes.');
}

const WRONG = new Set(['INVALID_LOGIN_CREDENTIALS', 'INVALID_PASSWORD', 'EMAIL_NOT_FOUND', 'USER_DISABLED']);

async function passwordOwner(email, password) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${firebaseConfig.apiKey}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const answer = await response.json().catch(() => ({}));
  if (response.ok) return answer.localId;
  const reason = String(answer.error?.message || '').split(' ')[0];
  if (WRONG.has(reason)) return null;
  if (reason === 'TOO_MANY_ATTEMPTS_TRY_LATER') throw no('RATE_LIMITED', 'Too many tries. Please wait a few minutes.');
  throw no('SIGN_IN_UNAVAILABLE', 'Sign-in is not working right now. Please try again, or use your email address.');
}

// Swaps a username and password for a login. The email behind the name never
// leaves the server, and every failure reads the same.
export async function signInWithUsername({ username, password }, address) {
  const wrong = no('SIGN_IN_FAILED', 'Wrong username or password');
  const name = normal(username);
  if (!name || name.length > 100 || typeof password !== 'string' || !password) throw wrong;
  await slowDown('sign-in', [name, address], 10, 15);
  await slowDown('sign-in-address', [address], 50, 15);
  const { docs } = await holders(name).get();
  const email = docs.length === 1 && docs[0].data().email;
  if (!email || await passwordOwner(email, password) !== docs[0].id) throw wrong;
  return adminAuth.createCustomToken(docs[0].id);
}
