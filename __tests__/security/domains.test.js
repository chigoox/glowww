jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
Object.assign(process.env, { VERCEL_PROJECT_ID: 'prj', VERCEL_TOKEN: 'secret', PLATFORM_DOMAIN: 'studio.test' });

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const routes = {
  list: require('@/app/api/domains/route'),
  verify: require('@/app/api/domains/verify/route'),
  one: require('@/app/api/domains/[domain]/route')
};

let db, dns, vercelCalls;
const realFetch = global.fetch;

beforeEach(() => {
  dns = {};
  vercelCalls = [];
  global.fetch = async (url, options = {}) => {
    const { hostname, pathname, searchParams } = new URL(url);
    if (hostname === 'api.vercel.com') {
      vercelCalls.push(`${options.method} ${pathname}`);
      return Response.json({});
    }
    return Response.json({ Answer: (dns[searchParams.get('name')] || []).map((data) => ({ data: `"${data}"` })) });
  };
  db = createFakeFirestore({
    'users/ann': { username: 'ann', subscriptionTier: 'pro' }, 'users/ann/sites/s1': { name: 'Shop', subdomain: 'annshop' },
    'users/bob': { username: 'bob', subscriptionTier: 'business' }, 'users/bob/sites/s2': { name: 'Bob', subdomain: 'bobs' },
    'users/ann/sites/s1/domains/ann.com': { domain: 'ann.com', verificationToken: 'glow-ann', status: 'active' },
    'domains/ann.com': { domain: 'ann.com', userId: 'ann', siteId: 's1', username: 'ann', site: 'annshop', status: 'active' }
  });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth({});
});
afterEach(() => { global.fetch = realFetch; });

const add = (as, body) => routes.list.POST(call('/api/domains', { method: 'POST', as, body }));
const list = (as, userId, siteId) => routes.list.GET(call(`/api/domains?userId=${userId}&siteId=${siteId}`, { as }));
const verify = (as, body) => routes.verify.POST(call('/api/domains/verify', { method: 'POST', as, body }));
const remove = (as, domain, body) => routes.one.DELETE(
  call(`/api/domains/${domain}`, { method: 'DELETE', as, body }), { params: Promise.resolve({ domain }) }
);

it('shows and changes domains only for the owner of the site', async () => {
  expect((await list('ann', 'ann', 's1')).status).toBe(200);
  expect((await list('bob', 'ann', 's1')).status).toBe(403);
  expect((await add('bob', { userId: 'ann', siteId: 's1', domain: 'x.com' })).status).toBe(403);
  expect((await add('bob', { siteId: 's1', domain: 'x.com' })).status).toBe(403);
  expect((await verify('bob', { userId: 'ann', siteId: 's1', domain: 'ann.com' })).status).toBe(403);
  expect((await remove('bob', 'ann.com', { userId: 'ann', siteId: 's1' })).status).toBe(403);
  expect(vercelCalls).toEqual([]);
});

it('accepts real domain names, and none of our own', async () => {
  for (const domain of ['', 'nope', 'http://x.com', 'x.com/../y', 'studio.test', 'bobs.studio.test', 7]) {
    expect((await add('ann', { siteId: 's1', domain })).status).toBe(400);
  }
  expect((await add('ann', { siteId: 's1', domain: 'Shop.Ann.com' })).status).toBe(200);
  expect(db.read('users/ann/sites/s1/domains/shop.ann.com').status).toBe('pending');
});

it('asks for a paid plan before a new domain, and leaves the ones already there alone', async () => {
  await db.collection('users').doc('ann').update({ subscriptionTier: 'free' });
  const refused = await add('ann', { siteId: 's1', domain: 'new.com' });
  expect(refused.status).toBe(403);
  expect((await refused.json()).error).toMatch(/Pro and Business/);
  expect(db.read('users/ann/sites/s1/domains/new.com')).toBeUndefined();
  expect((await add('ann', { siteId: 's1', domain: 'ann.com' })).status).toBe(200);
  expect(db.read('domains/ann.com').status).toBe('active');
});

it('keeps the code of a domain that was already added', async () => {
  const { verificationToken } = await (await add('ann', { siteId: 's1', domain: 'ann.com' })).json();
  expect(verificationToken).toBe('glow-ann');
  expect(db.read('users/ann/sites/s1/domains/ann.com').status).toBe('active');
});

it('connects a domain once its DNS record is there', async () => {
  const { verificationToken } = await (await add('bob', { siteId: 's2', domain: 'bob.com' })).json();
  expect((await (await verify('bob', { siteId: 's2', domain: 'bob.com' })).json()).ok).toBe(false);
  expect(vercelCalls).toEqual([]);
  dns['_glow-verify.bob.com'] = [verificationToken];
  expect((await (await verify('bob', { siteId: 's2', domain: 'bob.com' })).json()).ok).toBe(true);
  expect(db.read('domains/bob.com')).toMatchObject({ userId: 'bob', siteId: 's2', username: 'bob', site: 'bobs' });
  expect(db.read('users/bob/sites/s2').customDomain).toBe('bob.com');
});

it('does not take "already verified" from a record its owner can edit', async () => {
  await db.doc('users/bob/sites/s2/domains/ann.com').set({ domain: 'ann.com', verificationToken: 'x', status: 'verified' });
  const { ok } = await (await verify('bob', { userId: 'bob', siteId: 's2', domain: 'ann.com', attachOnly: true })).json();
  expect(ok).toBe(false);
  expect(db.read('domains/ann.com').userId).toBe('ann');
});

it('cannot disconnect a domain that points at someone else\'s site', async () => {
  await add('bob', { siteId: 's2', domain: 'ann.com' });
  expect((await remove('bob', 'ann.com', { siteId: 's2' })).status).toBe(200);
  expect(db.read('domains/ann.com').userId).toBe('ann');
  expect(vercelCalls).toEqual([]);
});

it('disconnects the owner\'s domain', async () => {
  expect((await remove('ann', 'ann.com', { siteId: 's1' })).status).toBe(200);
  expect(db.read('domains/ann.com')).toBeUndefined();
  expect(vercelCalls).toEqual(['DELETE /v10/projects/prj/domains/ann.com']);
});

it('stops a site claiming a domain that was removed', async () => {
  await db.doc('users/ann/sites/s1').update({ customDomain: 'ann.com' });
  expect((await remove('ann', 'ann.com', { siteId: 's1' })).status).toBe(200);
  expect(db.read('users/ann/sites/s1').customDomain).toBeNull();
});

it('leaves the site’s main domain alone when another one is removed', async () => {
  await db.doc('users/ann/sites/s1').update({ customDomain: 'main.com' });
  expect((await remove('ann', 'ann.com', { siteId: 's1' })).status).toBe(200);
  expect(db.read('users/ann/sites/s1').customDomain).toBe('main.com');
});
