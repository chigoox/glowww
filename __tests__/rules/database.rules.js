const {
  addDoc, collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, increment, orderBy, query, setDoc, updateDoc, where
} = require('firebase/firestore');
const { leave, nobody, person, server, wipe } = require('./emulator');

const RECORDS = {
  'users/ann': { email: 'ann@example.com', username: 'ann', fullName: 'Ann', tier: 'free', subscription: { plan: 'free' }, usage: { storageUsed: 5 } },
  'users/bob': { email: 'bob@example.com', username: 'bob', tier: 'free' },
  'users/boss': { email: 'boss@example.com', tier: 'admin' },
  'users/oldboss': { email: 'old@example.com', isAdmin: true },
  'users/planboss': { email: 'plan@example.com', subscription: { plan: 'admin' } },
  'users/ann/sites/s1': { id: 's1', userId: 'ann', name: 'Cuts', subdomain: 'cuts', isPublished: false },
  'users/ann/sites/s1/pages/home': { id: 'home', name: 'Home' },
  'users/ann/sites/s1/data/content': { editorState: 'x' },
  'users/ann/sites/s1/discounts/codes': { discountCodes: [] },
  'users/ann/discounts/global': { discountCodes: [], privateCodes: [{ code: 'SECRET' }] },
  'users/ann/orders/o1': { total: 1000, status: 'paid' },
  'users/ann/commerce/activeCart': { items: [] },
  'users/ann/messages/m1': { name: 'Joe', email: 'joe@example.com', read: false },
  'users/ann/mediaLibrary/m1': { url: 'https://example.com/a.png' },
  'sellers/ann': { stripeAccountId: 'acct_1' },
  'sellers/ann/orders/o1': { total: 1000 },
  'orders/o1': { userId: 'ann', total: 1000, createdAt: 1 },
  'products/p1': { userId: 'ann', name: 'Pomade', created: 1, metadata: { price: 10, category: 'hair' } },
  'products/p1/private/cost': { costPerItem: 4 },
  'domains/cuts.com': { userId: 'ann', site: 'cuts' },
  'pageTemplates/t1': { createdBy: 'ann', creatorEmail: 'ann@example.com', isListed: true, isActive: true, moderationStatus: 'pending', jsonData: '{}' },
  'pageTemplates/t1/versions/v1': { version: '1.0.0', createdAt: 1 },
  'templateCollections/c1': { isPublic: true, status: 'active', createdAt: 1 },
  'templateCollections/c2': { isPublic: false, status: 'active', createdAt: 1 },
  'Admin/Banner': { title: 'Hi' },
  'emailLogs/e1': { to: 'ann@example.com' },
  'idempotency/i1': { done: true }
};

const people = {};

beforeAll(() => {
  Object.assign(people, {
    server: server(), nobody: nobody(), ann: person('ann'), bob: person('bob'), boss: person('boss'), oldboss: person('oldboss'),
    planboss: person('planboss'), staff: person('staff', { role: 'admin' }), rolesStaff: person('rolesStaff', { roles: ['admin'] })
  });
});
afterAll(leave);

beforeEach(async () => {
  await wipe();
  await Promise.all(Object.entries(RECORDS).map(([path, data]) => setDoc(doc(people.server.db, path), data)));
});

const at = (who, path) => doc(people[who].db, path);
const list = (who, path, ...rest) => getDocs(query(collection(people[who].db, path), ...rest));
const everySite = (who) => getDocs(query(collectionGroup(people[who].db, 'sites'), where('subdomain', '==', 'cuts')));

const refused = (work) => expect(work).rejects.toMatchObject({ code: 'permission-denied' });

const allows = (cases) => it.each(Object.entries(cases))('%s', async (_, work) => { await work(); });
const refuses = (cases) => it.each(Object.entries(cases))('%s', async (_, work) => { await refused(work()); });

describe('an account can be', () => {
  allows({
    'read by its owner': () => getDoc(at('ann', 'users/ann')),
    'renamed by its owner': () => updateDoc(at('ann', 'users/ann'), { fullName: 'Ann B', phone: '1' }),
    'given editor, shop and shipping settings': () => setDoc(at('ann', 'users/ann'), {
      editorSettings: { theme: 'dark' }, editorSettingsUpdatedAt: 'now', siteInfo: { logo: 'x' }, shippingDefaultFrom: { zip: '1' }, shippingShippoToken: 't'
    }, { merge: true }),
    'charged for an upload': () => updateDoc(at('ann', 'users/ann'), { 'usage.storageUsed': increment(5), 'usage.imageCount': increment(1) }),
    'read by an admin': () => getDoc(at('boss', 'users/ann'))
  });
});

describe('an account cannot be', () => {
  refuses({
    'read by a visitor': () => getDoc(at('nobody', 'users/ann')),
    'read by someone else': () => getDoc(at('bob', 'users/ann')),
    'listed': () => list('bob', 'users'),
    'found by its username': () => list('nobody', 'users', where('username', '==', 'ann')),
    'edited by someone else': () => updateDoc(at('bob', 'users/ann'), { fullName: 'Bob' }),
    'made an admin by its owner': () => updateDoc(at('ann', 'users/ann'), { isAdmin: true }),
    'upgraded by its owner': () => updateDoc(at('ann', 'users/ann'), { tier: 'pro' }),
    'upgraded through its plan': () => updateDoc(at('ann', 'users/ann'), { 'subscription.plan': 'admin' }),
    'upgraded while changing something else': () => updateDoc(at('ann', 'users/ann'), { fullName: 'Ann', subscriptionTier: 'admin' }),
    'given another username': () => updateDoc(at('ann', 'users/ann'), { username: 'bob' }),
    'pointed at another Stripe customer': () => updateDoc(at('ann', 'users/ann'), { stripeCustomerId: 'cus_bob' }),
    'made in the browser': () => setDoc(doc(person('new').db, 'users/new'), { username: 'ann', tier: 'admin' }),
    'deleted in the browser': () => deleteDoc(at('ann', 'users/ann'))
  });
});

describe('a site can be', () => {
  allows({
    'listed by its owner': () => list('ann', 'users/ann/sites'),
    'edited by its owner': () => updateDoc(at('ann', 'users/ann/sites/s1'), { name: 'New', seoTitle: 'x', paymentProviders: { stripe: true } }),
    'given pages': () => setDoc(at('ann', 'users/ann/sites/s1/pages/about'), { name: 'About' }),
    'relieved of pages': () => deleteDoc(at('ann', 'users/ann/sites/s1/pages/home')),
    'given content': () => setDoc(at('ann', 'users/ann/sites/s1/data/globalUserProps'), { tree: {} }),
    'given discounts': () => setDoc(at('ann', 'users/ann/sites/s1/discounts/codes'), { discountCodes: [] }, { merge: true }),
    'read by an admin': () => getDoc(at('boss', 'users/ann/sites/s1'))
  });
});

describe('a site cannot be', () => {
  refuses({
    'read by a visitor': () => getDoc(at('nobody', 'users/ann/sites/s1')),
    'read by someone else': () => list('bob', 'users/ann/sites'),
    'searched for across accounts': () => everySite('ann'),
    'read page by page': () => list('nobody', 'users/ann/sites/s1/pages'),
    'edited by someone else': () => setDoc(at('bob', 'users/ann/sites/s1/pages/home'), { name: 'Hacked' }),
    'moved to a taken address': () => updateDoc(at('ann', 'users/ann/sites/s1'), { subdomain: 'bobs' }),
    'given a domain nobody checked': () => updateDoc(at('ann', 'users/ann/sites/s1'), { customDomain: 'bank.com' }),
    'published without a copy for visitors': () => updateDoc(at('ann', 'users/ann/sites/s1'), { isPublished: true }),
    'given a copy in the browser': () => setDoc(at('ann', 'users/ann/sites/s1/live/home'), { name: 'Home' }),
    'given to someone else': () => updateDoc(at('ann', 'users/ann/sites/s1'), { userId: 'bob' }),
    'made in the browser, past the plan limit': () => setDoc(at('ann', 'users/ann/sites/s2'), { name: 'Two', subdomain: 'two' }),
    'deleted in the browser': () => deleteDoc(at('ann', 'users/ann/sites/s1'))
  });
});

describe('a shop lets', () => {
  allows({
    'anyone see products': () => list('nobody', 'products', where('userId', '==', 'ann'), orderBy('created', 'desc')),
    'its owner sort products into collections': () => updateDoc(at('ann', 'products/p1'), { 'metadata.collections': ['New'] }),
    'its owner see what a product costs them': () => getDoc(at('ann', 'products/p1/private/cost')),
    'its owner open a product without a cost': () => getDoc(at('ann', 'products/p1/private/none')),
    'its owner see orders': () => list('ann', 'orders', where('userId', '==', 'ann'), orderBy('createdAt', 'desc')),
    'its owner set discounts': () => setDoc(at('ann', 'users/ann/discounts/global'), { discountCodes: [] }, { merge: true }),
    'a shopper keep a cart': () => setDoc(at('bob', 'users/bob/commerce/cart__s1'), { items: [1] }),
    'a shopper record cart events': () => addDoc(collection(people.bob.db, 'users/bob/cartEventBatches'), { count: 1 })
  });
});

describe('a shop does not let', () => {
  refuses({
    'someone else change a product': () => updateDoc(at('bob', 'products/p1'), { 'metadata.collections': [] }),
    'its owner reprice past Stripe': () => updateDoc(at('ann', 'products/p1'), { 'metadata.price': 1 }),
    'its owner give products away': () => updateDoc(at('ann', 'products/p1'), { userId: 'bob' }),
    'a product be made in the browser': () => addDoc(collection(people.ann.db, 'products'), { userId: 'ann' }),
    'a shopper see what a product costs the seller': () => getDoc(at('nobody', 'products/p1/private/cost')),
    'another seller see what a product costs': () => getDoc(at('bob', 'products/p1/private/cost')),
    'a cost be changed past the server': () => setDoc(at('ann', 'products/p1/private/cost'), { costPerItem: 1 }),
    'someone else see orders': () => list('bob', 'orders', where('userId', '==', 'ann')),
    'anyone list every order': () => list('ann', 'orders'),
    'an order be edited': () => updateDoc(at('ann', 'orders/o1'), { total: 1 }),
    'a buyer rewrite an order': () => updateDoc(at('ann', 'users/ann/orders/o1'), { total: 9999 }),
    'anyone read private discount codes': () => getDoc(at('nobody', 'users/ann/discounts/global')),
    'anyone read a cart': () => getDoc(at('nobody', 'users/ann/commerce/activeCart')),
    'anyone write a cart': () => setDoc(at('nobody', 'users/ann/commerce/activeCart'), { items: [] }),
    'anyone read payout details': () => getDoc(at('ann', 'sellers/ann')),
    'anyone rewrite a seller order': () => updateDoc(at('ann', 'sellers/ann/orders/o1'), { total: 1 })
  });
});

describe('templates let', () => {
  allows({
    'their maker save a new version': async () => {
      await addDoc(collection(people.ann.db, 'pageTemplates/t1/versions'), { version: '1.1.0' });
      await list('ann', 'pageTemplates/t1/versions', orderBy('createdAt', 'desc'));
      await updateDoc(at('ann', 'pageTemplates/t1'), { currentVersion: '1.1.0', lastUpdated: 1, totalVersions: 2, jsonData: '{"a":1}', aiMetadata: {} });
    },
    'an admin moderate': () => updateDoc(at('boss', 'pageTemplates/t1'), { moderationStatus: 'approved' }),
    'an admin list and delete': async () => {
      await list('boss', 'pageTemplates', where('moderationStatus', '==', 'pending'));
      await deleteDoc(at('boss', 'pageTemplates/t1'));
    },
    'anyone browse galleries': () => list('nobody', 'templateCollections', where('isPublic', '==', true), where('status', '==', 'active')),
    'someone keep a history of what they opened': async () => {
      await setDoc(at('bob', 'users/bob/templateActivity/a1'), { type: 'view' });
      await list('bob', 'users/bob/templateActivity');
    }
  });
});

describe('templates do not let', () => {
  refuses({
    'someone else read one, with its maker’s email': () => getDoc(at('bob', 'pageTemplates/t1')),
    'anyone list them': () => list('nobody', 'pageTemplates', where('isActive', '==', true)),
    'someone else read a version': () => list('bob', 'pageTemplates/t1/versions'),
    'someone else edit one': () => updateDoc(at('bob', 'pageTemplates/t1'), { jsonData: '{}' }),
    'their maker approve them': () => updateDoc(at('ann', 'pageTemplates/t1'), { moderationStatus: 'approved' }),
    'their maker feature them': () => updateDoc(at('ann', 'pageTemplates/t1'), { isFeatured: true }),
    'anyone open a private gallery': () => getDoc(at('bob', 'templateCollections/c2')),
    'anyone edit a gallery': () => updateDoc(at('bob', 'templateCollections/c1'), { featured: true })
  });
});

describe('admins are', () => {
  const setBanner = (who) => () => updateDoc(at(who, 'Admin/Banner'), { title: 'New' });
  allows({
    'people with an admin account': setBanner('boss'),
    'people marked as admin': setBanner('oldboss'),
    'people on the admin plan': setBanner('planboss'),
    'people whose login says so': setBanner('staff'),
    'people with an admin role': setBanner('rolesStaff')
  });
});

describe('nobody but the server touches', () => {
  refuses({
    'the banner, unless admin': () => updateDoc(at('bob', 'Admin/Banner'), { title: 'Hacked' }),
    'domains': () => getDoc(at('ann', 'domains/cuts.com')),
    'email records': () => getDoc(at('ann', 'emailLogs/e1')),
    'messages from visitors, not even their owner': () => getDoc(at('ann', 'users/ann/messages/m1')),
    'a visitor writing a message straight in': () => setDoc(at('nobody', 'users/ann/messages/m2'), { name: 'x' }),
    'payment locks': () => setDoc(at('ann', 'idempotency/i1'), {}),
    'anything new': () => setDoc(at('ann', 'somethingNew/x'), {}),
    'anything new under an account': () => setDoc(at('ann', 'users/ann/somethingNew/x'), {})
  });
});
