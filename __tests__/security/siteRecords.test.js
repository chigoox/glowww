// Sites are made, moved and deleted by the server: it holds people to their plan
// and keeps one web address from pointing at two sites.
jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const route = require('@/app/api/user/sites/route');
const available = require('@/app/api/subdomain-available/route');
const { getPage, getSitePages } = require('@/lib/sites');

let db;
beforeEach(() => {
  db = createFakeFirestore({
    'users/ann': { username: 'ann', subscriptionTier: 'free', usage: { sitesCount: 0, imageCount: 4 } },
    'users/ann/sites/s1': { id: 's1', name: 'Shop', subdomain: 'annshop', isPublished: true, userId: 'ann' },
    'users/ann/sites/s1/pages/p1': { name: 'home', isHome: true },
    'users/ann/sites/s1/data/content': { editorState: 'x' },
    'users/ann/sites/s1/discounts/codes': { codes: [] },
    'users/ann/sites/s1/domains/ann.com': { domain: 'ann.com', status: 'active' },
    'domains/ann.com': { userId: 'ann', siteId: 's1', username: 'ann', site: 'annshop' },
    'users/bob': { username: 'bob' },
    'users/pat': { username: 'pat', subscriptionTier: 'pro' },
    'users/pat/sites/s2': { id: 's2', name: 'Pat', subdomain: 'pat', userId: 'pat' },
    'domains/pat.com': { userId: 'pat', siteId: 's2', username: 'pat', site: 'pat' }
  });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth({});
});

const send = (method) => (as, body) => route[method](call('/api/user/sites', { method, as, body }));
const create = send('POST');
const move = send('PATCH');
const remove = send('DELETE');
const sitesOf = async (uid) => (await db.collection(`users/${uid}/sites`).get()).docs.map((d) => d.data());

describe('creating a site', () => {
  it('starts as a draft with a home page, at the address asked for', async () => {
    const response = await create('bob', { name: ' Bob Cuts ', description: 'Barber', subdomain: 'Bob-Cuts', isPublished: true, customDomain: 'pat.com', userId: 'ann' });
    const { site } = await response.json();
    expect(response.status).toBe(200);
    expect(db.read(`users/bob/sites/${site.id}`)).toMatchObject({
      id: site.id, name: 'Bob Cuts', description: 'Barber', subdomain: 'bob-cuts', userId: 'bob',
      isPublished: false, isMainSite: true, customDomain: null, seoTitle: 'Bob Cuts', seoIndex: true
    });
    const [home] = await getSitePages('bob', site.id);
    expect(home).toMatchObject({ name: 'home', isHome: true });
    expect((await getPage('bob', site.id, home.id)).content.ROOT.isCanvas).toBe(true);
    expect(db.read('users/bob').usage.sitesCount).toBe(1);
  });

  it('makes an address from the name when none is given', async () => {
    const { site } = await (await create('bob', { name: "Bob's Cuts!" })).json();
    expect(site.subdomain).toBe('bobs-cuts');
  });

  it('finds a free address when none is given and the obvious one is gone', async () => {
    const { site } = await (await create('bob', { name: 'Ann Shop!', subdomain: undefined })).json();
    expect(site.subdomain).toBe('ann-shop');
    const second = await create('pat', { name: 'Annshop' });
    expect(second.status).toBe(200);
    expect((await second.json()).site.subdomain).toMatch(/^annshop-\d+$/);
  });

  it.each(['美容室', 'Admin', 'x'.repeat(90)])('gives %s an address too', async (name) => {
    const response = await create('bob', { name });
    expect(response.status).toBe(200);
    expect((await response.json()).site.subdomain).toMatch(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/);
  });

  it('counts the real sites, not the number on the account', async () => {
    const response = await create('ann', { name: 'Second' });
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'SITE_LIMIT', error: 'Your plan includes 1 site. Upgrade to add more.' });
    expect(await sitesOf('ann')).toHaveLength(1);
  });

  it('lets a paid plan have more', async () => {
    expect((await create('pat', { name: 'Second' })).status).toBe(200);
    expect((await sitesOf('pat')).filter((s) => s.isMainSite)).toHaveLength(0);
  });

  it('refuses an address somebody has, a reserved one and a broken one', async () => {
    expect((await create('bob', { name: 'Bob', subdomain: 'annshop' })).status).toBe(409);
    for (const subdomain of ['admin', '-bob', 'bob.cuts', 'x'.repeat(64), 7]) {
      expect((await create('bob', { name: 'Bob', subdomain })).status).toBe(400);
    }
    for (const name of ['', '   ', undefined, {}]) expect((await create('bob', { name })).status).toBe(400);
    expect(await sitesOf('bob')).toHaveLength(0);
  });

  it('needs a login and an account', async () => {
    expect((await create(undefined, { name: 'Bob' })).status).toBe(401);
    expect((await create('ghost', { name: 'Ghost' })).status).toBe(404);
  });
});

describe('changing a site address', () => {
  it('takes the custom domain along', async () => {
    const response = await move('ann', { siteId: 's1', subdomain: 'ann-new' });
    expect(await response.json()).toEqual({ ok: true, subdomain: 'ann-new' });
    expect(db.read('users/ann/sites/s1').subdomain).toBe('ann-new');
    expect(db.read('domains/ann.com').site).toBe('ann-new');
    expect(db.read('domains/pat.com').site).toBe('pat');
  });

  it('refuses an address in use, and accepts the one it already has', async () => {
    expect((await move('ann', { siteId: 's1', subdomain: 'pat' })).status).toBe(409);
    expect((await move('ann', { siteId: 's1', subdomain: 'annshop' })).status).toBe(200);
    expect((await move('ann', { siteId: 's1', subdomain: 'www' })).status).toBe(400);
  });

  it("can't touch somebody else's site", async () => {
    expect((await move('ann', { siteId: 's2', subdomain: 'mine' })).status).toBe(404);
    expect((await move(undefined, { siteId: 's1', subdomain: 'mine' })).status).toBe(401);
    expect(db.read('users/pat/sites/s2').subdomain).toBe('pat');
  });
});

describe('deleting a site', () => {
  it('removes everything under it and frees its web address', async () => {
    expect((await remove('ann', { siteId: 's1' })).status).toBe(200);
    for (const path of ['', '/pages/p1', '/data/content', '/discounts/codes', '/domains/ann.com']) {
      expect(db.read(`users/ann/sites/s1${path}`)).toBeUndefined();
    }
    expect(db.read('domains/ann.com')).toBeUndefined();
    expect(db.read('domains/pat.com')).toBeDefined();
    expect(db.read('users/ann').usage).toMatchObject({ sitesCount: 0, imageCount: 4 });
  });

  it("can't touch somebody else's site", async () => {
    expect((await remove('ann', { siteId: 's2' })).status).toBe(404);
    expect(db.read('users/pat/sites/s2')).toBeDefined();
  });
});

describe('checking an address', () => {
  const check = (subdomain) => available.GET(call(`/api/subdomain-available?subdomain=${subdomain}`)).then((r) => r.json());
  it('gives the same answer the server gives when saving', async () => {
    expect(await check('free-one')).toMatchObject({ ok: true, available: true });
    expect(await check('annshop')).toMatchObject({ available: false, reason: 'taken' });
    for (const name of ['staging', 'admin']) expect(await check(name)).toMatchObject({ available: false, reason: 'reserved' });
  });
});
