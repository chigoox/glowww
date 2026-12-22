// Accounts are made and changed by the server, so nobody can hand themselves a
// paid plan, take someone's username or read an email address out of the database.
jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const account = require('@/app/api/account/route');
const username = require('@/app/api/account/username/route');
const signIn = require('@/app/api/account/sign-in/route');

const PASSWORDS = { 'ann@example.test': ['ann', 'correct horse'] };
const realFetch = global.fetch;
let db, passwordChecks;

beforeEach(() => {
  db = createFakeFirestore({
    'users/ann': { uid: 'ann', email: 'ann@example.test', username: 'ann', fullName: 'Ann', subscriptionTier: 'pro' },
    'users/ann/sites/s1': { name: 'Shop', subdomain: 'annshop' },
    'domains/ann.com': { userId: 'ann', siteId: 's1', username: 'ann', site: 'annshop' },
    'domains/bob.com': { userId: 'bob', siteId: 's2', username: 'bob', site: 'bobs' }
  });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth({ zoe: { email: 'Zoe.Q+shop@example.test', name: 'Zoe Q', picture: 'https://img.test/zoe.png', firebase: { sign_in_provider: 'google.com' } } });
  passwordChecks = [];
  global.fetch = async (url, options) => {
    const { hostname, pathname } = new URL(url);
    if (hostname !== 'identitytoolkit.googleapis.com' || pathname !== '/v1/accounts:signInWithPassword') throw new Error(`unexpected request to ${url}`);
    const { email, password } = JSON.parse(options.body);
    passwordChecks.push(email);
    const [uid, right] = PASSWORDS[email] || [];
    return uid && right === password
      ? Response.json({ localId: uid })
      : Response.json({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } }, { status: 400 });
  };
});
afterEach(() => { global.fetch = realFetch; });

const open = (as, body = {}) => account.POST(call('/api/account', { method: 'POST', as, body }));
const rename = (as, body) => account.PATCH(call('/api/account', { method: 'PATCH', as, body }));
const isFree = (name) => username.GET(call(`/api/account/username?name=${encodeURIComponent(name)}`)).then((r) => r.json());
const enter = (body, headers) => signIn.POST(call('/api/account/sign-in', { method: 'POST', body, headers }));

describe('opening an account', () => {
  it('starts everyone on the free plan, whatever they ask for', async () => {
    const response = await open('bob', { username: 'BobCuts', fullName: 'Bob', phone: '555', subscriptionTier: 'admin', tier: 'admin', isAdmin: true, uid: 'ann', email: 'x@y.z' });
    expect(response.status).toBe(200);
    const saved = db.read('users/bob');
    expect(saved).toMatchObject({
      uid: 'bob', email: 'bob@example.test', username: 'bobcuts', fullName: 'Bob', phone: '555', provider: 'email',
      subscriptionTier: 'free', subscription: { plan: 'free', status: 'active' }, usage: { sitesCount: 0 }
    });
    expect(saved.tier).toBeUndefined();
    expect(saved.isAdmin).toBeUndefined();
  });

  it('leaves an existing account as it is', async () => {
    expect((await open('ann', { username: 'other', fullName: 'Other' })).status).toBe(200);
    expect(db.read('users/ann')).toMatchObject({ username: 'ann', fullName: 'Ann', subscriptionTier: 'pro' });
  });

  it('finishes a half-made account without touching its plan', async () => {
    db.seed({ 'users/bob': { editorSettings: { theme: 'dark' }, subscriptionTier: 'pro' } });
    await open('bob', { username: 'bob' });
    expect(db.read('users/bob')).toMatchObject({ username: 'bob', email: 'bob@example.test', editorSettings: { theme: 'dark' }, subscriptionTier: 'pro' });
  });

  it('refuses a username that is taken, reserved or unusable in an address', async () => {
    expect((await open('bob', { username: 'ANN' })).status).toBe(409);
    for (const name of ['ab', 'admin', 'has space', 'a/b', '-', 'x'.repeat(31), 7]) {
      expect((await open('bob', { username: name })).status).toBe(400);
    }
    expect(db.read('users/bob')).toBeUndefined();
  });

  it('picks a usable, free username for someone who signs in with Google', async () => {
    const response = await open('zoe');
    expect(response.status).toBe(200);
    const saved = db.read('users/zoe');
    expect(saved.username).toMatch(/^zoe-q-shop/);
    expect(saved.username).toMatch(/^[a-z0-9_-]{3,30}$/);
    expect(saved).toMatchObject({ provider: 'google', fullName: 'Zoe Q', photoURL: 'https://img.test/zoe.png' });
  });

  it('needs a login', async () => {
    expect((await open(undefined, { username: 'bob' })).status).toBe(401);
  });
});

describe('changing a username', () => {
  it('moves the owner and their custom domains, and nobody else', async () => {
    expect((await rename('ann', { username: 'Ann-Studio' })).status).toBe(200);
    expect(db.read('users/ann')).toMatchObject({ username: 'ann-studio', subscriptionTier: 'pro' });
    expect(db.read('domains/ann.com').username).toBe('ann-studio');
    expect(db.read('domains/bob.com').username).toBe('bob');
  });

  it('refuses a name someone else has', async () => {
    await open('bob', { username: 'bob' });
    expect((await rename('ann', { username: 'bob' })).status).toBe(409);
    expect((await rename('ann', { username: 'admin' })).status).toBe(400);
    expect(db.read('users/ann').username).toBe('ann');
  });

  it('accepts your own current name', async () => {
    expect((await rename('ann', { username: 'ann' })).status).toBe(200);
  });

  it('needs an account to rename', async () => {
    expect((await rename('nobody', { username: 'someone' })).status).toBe(404);
  });
});

describe('checking a username', () => {
  it('says free or not, and nothing about the person', async () => {
    expect(await isFree('ANN')).toEqual({ ok: true, available: false, reason: 'taken' });
    expect(await isFree('fresh')).toEqual({ ok: true, available: true });
    expect(await isFree('admin')).toEqual({ ok: true, available: false, reason: 'reserved' });
    expect(await isFree('no way')).toEqual({ ok: true, available: false, reason: 'invalid' });
  });
});

describe('signing in with a username', () => {
  it('gives a login for the right password', async () => {
    const response = await enter({ username: 'Ann', password: 'correct horse' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, token: 'custom-ann' });
  });

  it('answers a wrong password and an unknown name the same way', async () => {
    const wrong = await enter({ username: 'ann', password: 'guess' });
    const unknown = await enter({ username: 'nobody', password: 'guess' });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    const answers = [await wrong.text(), await unknown.text()];
    expect(answers[0]).toBe(answers[1]);
    expect(answers[0]).not.toContain('example.test');
  });

  it('refuses when the password belongs to a different account than the name', async () => {
    db.seed({ 'users/mallory': { username: 'mallory', email: 'ann@example.test' } });
    expect((await enter({ username: 'mallory', password: 'correct horse' })).status).toBe(401);
  });

  it('refuses anything that is not a name and a password', async () => {
    for (const body of [{}, { username: 'ann' }, { username: { x: 1 }, password: 'p' }, { username: 'ann', password: 7 }]) {
      expect((await enter(body)).status).toBe(401);
    }
    expect(passwordChecks).toEqual([]);
  });

  it('stops guessing after a while', async () => {
    const from = (address) => ({ 'x-forwarded-for': address });
    const answers = [];
    for (let i = 0; i < 12; i++) answers.push((await enter({ username: 'ann', password: `guess ${i}` }, from('203.0.113.9'))).status);
    expect(answers.slice(0, 10)).toEqual(Array(10).fill(401));
    expect(answers.slice(10)).toEqual([429, 429]);
    expect((await enter({ username: 'ann', password: 'correct horse' }, from('198.51.100.4'))).status).toBe(200);
  });

  it('says so when the password service is down, instead of blaming the password', async () => {
    global.fetch = async () => Response.json({ error: { message: 'BACKEND' } }, { status: 503 });
    expect((await enter({ username: 'ann', password: 'correct horse' })).status).toBe(503);
  });
});
