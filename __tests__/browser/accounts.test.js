// The browser's account library against the real routes. Only Google's login
// service, the database and the network are stand-ins.
jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null, authStateReady: async () => {} }, db: {}, googleProvider: {} }));
jest.mock('@/lib/firestoreDebug', () => require('../support/browserFirestore'));
jest.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: jest.fn(), signInWithEmailAndPassword: jest.fn(), signInWithPopup: jest.fn(),
  signInWithCustomToken: jest.fn(), signOut: jest.fn(), updateProfile: jest.fn()
}));

const login = require('firebase/auth');
const firebase = require('@/lib/firebaseAdmin');
const { auth } = require('@/lib/firebase');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { createFakeAuth } = require('../support/http');
const { serveRoutes } = require('../support/serveRoutes');
const { changeUsername, checkUsernameExists, createUser, signInWithEmail, signInWithGoogle, signInWithUsername } = require('@/lib/auth');

let db, removed;
const person = (uid) => ({ uid, email: `${uid}@example.test`, getIdToken: async () => `token-${uid}`, delete: async () => { removed.push(uid); } });
const enters = (uid) => async () => { auth.currentUser = person(uid); return { user: auth.currentUser }; };

const realFetch = global.fetch;
beforeEach(() => {
  removed = [];
  auth.currentUser = null;
  db = createFakeFirestore({ 'users/ann': { uid: 'ann', email: 'ann@example.test', username: 'ann', subscriptionTier: 'pro' } });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth({ zoe: { firebase: { sign_in_provider: 'google.com' } } });
  require('../support/browserFirestore').use(db);
  global.fetch = serveRoutes({
    '/api/account': require('@/app/api/account/route'),
    '/api/account/username': require('@/app/api/account/username/route'),
    '/api/account/sign-in': require('@/app/api/account/sign-in/route')
  }, { 'identitytoolkit.googleapis.com': () => Response.json({ localId: 'ann' }) });
});
afterEach(() => { global.fetch = realFetch; });

it('signs someone up', async () => {
  login.createUserWithEmailAndPassword.mockImplementation(enters('bob'));
  expect((await createUser('bob@example.test', 'secret1', 'BobCuts', 'Bob', '555')).uid).toBe('bob');
  expect(db.read('users/bob')).toMatchObject({ username: 'bobcuts', fullName: 'Bob', phone: '555', subscriptionTier: 'free' });
});

it('says a username is taken before making a login', async () => {
  login.createUserWithEmailAndPassword.mockClear();
  await expect(createUser('bob@example.test', 'secret1', 'Ann', 'Bob')).rejects.toThrow('already exists');
  expect(login.createUserWithEmailAndPassword).not.toHaveBeenCalled();
});

it('takes the login back when the account could not be made, so the person can try again', async () => {
  login.createUserWithEmailAndPassword.mockImplementation(async () => {
    db.doc('users/fast').set({ username: 'bobcuts' }); // someone takes the name meanwhile
    return enters('bob')();
  });
  await expect(createUser('bob@example.test', 'secret1', 'bobcuts', 'Bob')).rejects.toThrow('already exists');
  expect(removed).toEqual(['bob']);
});

it('opens an account the first time someone comes in with Google, and only then', async () => {
  login.signInWithPopup.mockImplementation(enters('zoe'));
  await signInWithGoogle();
  expect(db.read('users/zoe')).toMatchObject({ provider: 'google', username: 'zoe' });
  login.signInWithPopup.mockImplementation(enters('ann'));
  await signInWithGoogle();
  expect(db.read('users/ann')).toMatchObject({ username: 'ann', subscriptionTier: 'pro' });
});

it('finishes an account that was left half made', async () => {
  login.signInWithEmailAndPassword.mockImplementation(enters('bob'));
  await signInWithEmail('bob@example.test', 'secret1');
  expect(db.read('users/bob').username).toBe('bob');
});

it('signs in with a username without learning the email address', async () => {
  login.signInWithCustomToken.mockImplementation(async (_, token) => enters(token.replace('custom-', ''))());
  expect((await signInWithUsername('Ann', 'right')).uid).toBe('ann');
  await expect(signInWithUsername('nobody', 'right')).rejects.toThrow('Wrong username or password');
});

it('checks and changes usernames', async () => {
  expect(await checkUsernameExists('ANN')).toBe(true);
  expect(await checkUsernameExists('free-name')).toBe(false);
  auth.currentUser = person('ann');
  expect(await changeUsername('Annie')).toBe('annie');
  expect(db.read('users/ann').username).toBe('annie');
});
