// The calls server routes make read like the browser library, but must reach the
// database as the server, never as an anonymous visitor.
jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const fs = require('@/lib/serverFirestore');

const { db, Timestamp } = fs;

beforeEach(() => {
  firebase.adminDb = createFakeFirestore({
    'users/ann': { name: 'Ann', visits: 1, tags: ['a'] },
    'users/bob': { name: 'Bob', visits: 5 },
    'users/cat': { name: 'Cat', visits: 3 },
    'users/ann/sites/s1': { subdomain: 'ann' },
    'users/bob/sites/s2': { subdomain: 'bob' },
  });
});

const names = async (...steps) => (await fs.getDocs(fs.query(fs.collection(db, 'users'), ...steps))).docs.map((d) => d.data().name);

it('reads one record, and says when it is missing', async () => {
  const ann = await fs.getDoc(fs.doc(db, 'users', 'ann'));
  expect([ann.id, ann.exists(), ann.data().name]).toEqual(['ann', true, 'Ann']);
  const none = await fs.getDoc(fs.doc(db, 'users', 'nobody'));
  expect([none.exists(), none.data()]).toEqual([false, undefined]);
});

it('filters, sorts, limits and pages', async () => {
  expect(await names(fs.where('visits', '>', 2), fs.orderBy('visits', 'desc'), fs.limit(1))).toEqual(['Bob']);
  const [first] = (await fs.getDocs(fs.query(fs.collection(db, 'users'), fs.orderBy('visits')))).docs;
  expect(await names(fs.orderBy('visits'), fs.startAfter(first))).toEqual(['Cat', 'Bob']);
});

it('looks through a whole list', async () => {
  const all = await fs.getDocs(fs.collection(db, 'users'));
  const seen = [];
  all.forEach((d) => seen.push(d.id));
  expect([all.size, all.empty, seen]).toEqual([3, false, ['ann', 'bob', 'cat']]);
});

it('finds records in every account', async () => {
  const found = await fs.getDocs(fs.query(fs.collectionGroup(db, 'sites'), fs.where('subdomain', '==', 'bob')));
  expect(found.docs.map((d) => d.id)).toEqual(['s2']);
});

it('writes, changes and deletes', async () => {
  const ref = await fs.addDoc(fs.collection(db, 'users', 'ann', 'notes'), { text: 'hi' });
  expect((await fs.getDoc(ref)).data()).toEqual({ text: 'hi' });
  await fs.setDoc(ref, { more: 1 }, { merge: true });
  await fs.updateDoc(ref, { text: 'bye' });
  expect((await fs.getDoc(ref)).data()).toEqual({ text: 'bye', more: 1 });
  await fs.deleteDoc(ref);
  expect((await fs.getDoc(ref)).exists()).toBe(false);
  expect(fs.doc(fs.collection(db, 'users')).id).toBeTruthy();
});

it('counts up, adds to lists and stamps the time', async () => {
  const ann = fs.doc(db, 'users', 'ann');
  await fs.updateDoc(ann, { visits: fs.increment(2), tags: fs.arrayUnion('b'), seen: fs.serverTimestamp() });
  await fs.updateDoc(ann, { tags: fs.arrayRemove('a') });
  expect((await fs.getDoc(ann)).data()).toMatchObject({ visits: 3, tags: ['b'], seen: expect.any(Timestamp) });
});

it('counts and averages without reading every record', async () => {
  const users = fs.collection(db, 'users');
  expect((await fs.getCountFromServer(users)).data().count).toBe(3);
  const summary = await fs.getAggregateFromServer(users, { n: fs.count(), total: fs.sum('visits'), mean: fs.average('visits') });
  expect(summary.data()).toEqual({ n: 3, total: 9, mean: 3 });
});

it.each([[undefined], [''], [null], ['ann/sites/s1'], ['..']])('refuses %p as an id', (id) => {
  expect(() => fs.doc(db, 'users', id)).toThrow('record id');
});

it('says so when the server has no database key', () => {
  firebase.adminDb = null;
  expect(() => fs.doc(db, 'users', 'ann')).toThrow('FIREBASE_SERVICE_ACCOUNT_BASE64');
});
