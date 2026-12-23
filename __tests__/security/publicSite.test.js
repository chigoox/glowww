// What a visitor can see of someone's site.
jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const { newPage } = require('@/lib/sites');
const { GET } = require('@/app/api/public/site/route');

const page = (id, fields) => ({ ...newPage({ name: id, content: { ROOT: { type: 'Root', props: { from: id } } }, ...fields }), id, createdAt: new Date(1) });
const site = (fields) => ({ userId: 'ann', isPublished: true, createdAt: new Date(1), ...fields });

let db;
beforeEach(() => {
  db = createFakeFirestore({
    'users/ann': { username: 'ann', email: 'ann@example.test' },
    'users/bob': { username: 'bob' },
    'users/root': { username: 'root', tier: 'admin' },
    'users/ann/sites/live': site({ name: 'Ann Cuts', subdomain: 'anncuts', paymentProviders: { stripe: true }, notes: 'private' }),
    'users/ann/sites/live/pages/home': page('home', { isHome: true }),
    'users/ann/sites/live/pages/about': page('about', { slug: 'about-us' }),
    'users/ann/sites/live/pages/team': { ...page('team', { parentKey: 'about' }), key: 'team' },
    'users/ann/sites/draft': site({ name: 'Secret', subdomain: 'secret', isPublished: false }),
    'users/ann/sites/draft/pages/home': page('home', { isHome: true })
  });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth();
});

const visit = async ({ username = 'ann', site: name = 'anncuts', page: path, as } = {}) => {
  const query = new URLSearchParams({ username, site: name, ...(path === undefined ? {} : { page: path }) });
  const response = await GET(call(`/api/public/site?${query}`, { as }));
  return { status: response.status, ...(await response.json()) };
};

it('shows a published page to anyone, and nothing the owner keeps to themselves', async () => {
  const seen = await visit();
  expect(seen).toMatchObject({
    status: 200,
    site: { id: 'live', userId: 'ann', name: 'Ann Cuts', subdomain: 'anncuts', isPublished: true },
    page: { id: 'home', name: 'home', content: { ROOT: { props: { from: 'home' } } } }
  });
  expect(JSON.stringify(seen)).not.toMatch(/private|example\.test/);
});

it('lists the pages for the menu, with nothing but their names and addresses', async () => {
  const { pages } = await visit({ page: 'team' });
  expect(pages).toEqual([
    { key: 'home', name: 'Home', path: '/', parentKey: null, isHome: true },
    { key: 'about-us', name: 'about', path: '/about-us', parentKey: null, isHome: false },
    { key: 'team', name: 'team', path: '/team', parentKey: 'about-us', isHome: false }
  ]);
});

it.each([['anncuts'], ['Ann Cuts'], ['Ann%20Cuts']])('finds the site as %s', async (name) => {
  expect((await visit({ username: 'ANN', site: name })).site?.id).toBe('live');
});

it.each([
  ['', 'home'], ['about-us', 'about'], ['/about-us/', 'about'], ['About-Us', 'about'], ['about', 'about'], ['team', 'team']
])('opens the page at "%s"', async (path, id) => {
  expect((await visit({ page: path })).page?.id).toBe(id);
});

it.each([
  ['page', { page: 'nowhere' }], ['site', { site: 'nowhere' }], ['person', { username: 'nobody' }]
])('says so when there is no such %s', async (_, where) => {
  expect(await visit(where)).toMatchObject({ status: 404, code: 'NOT_FOUND' });
});

it.each([[undefined], ['bob']])('hides a draft from %s', async (as) => {
  expect(await visit({ site: 'secret', as })).toMatchObject({ status: 404, code: 'NOT_FOUND' });
});

it.each([['ann'], ['root']])('lets %s look at the draft', async (as) => {
  expect(await visit({ site: 'secret', as })).toMatchObject({ status: 200, site: { id: 'draft', isPublished: false } });
});

it('picks the published site when a draft has the same name', async () => {
  await db.doc('users/ann/sites/draft').update({ name: 'Ann Cuts' });
  expect((await visit({ site: 'Ann Cuts', as: 'ann' })).site.id).toBe('live');
});

it('goes by the address before the name, because only the address is unique', async () => {
  await db.doc('users/ann/sites/draft').update({ name: 'anncuts', isPublished: true });
  expect((await visit({ site: 'anncuts' })).site.id).toBe('live');
});

it('says a page is damaged instead of showing an empty one', async () => {
  await db.doc('users/ann/sites/live/pages/home').update({ content: 'not a page' });
  expect(await visit()).toMatchObject({ status: 500, code: 'DECOMPRESS_FAIL' });
});

it('reads pages saved before they were compressed', async () => {
  await db.doc('users/ann/sites/live/pages/home').update({ content: '{"ROOT":{"type":"Root"}}' });
  expect((await visit()).page.content.ROOT.type).toEqual({ resolvedName: 'Root' });
});

it('sends nothing that could run', async () => {
  const block = (name, props, more) => ({ type: { resolvedName: name }, props, nodes: [], linkedNodes: {}, parent: 'ROOT', ...more });
  const page = { ROOT: block('Root', {}, { nodes: ['b', 'p'], parent: null }), b: block('Button', { text: 'Go', customScript: 'steal()' }), p: block('Paragraph', { content: '<p onclick="steal()">Hi</p>' }) };
  await db.doc('users/ann/sites/live/pages/home').update({ content: JSON.stringify(page) });
  expect(JSON.stringify(await visit())).not.toContain('steal');
});

describe('what search engines are told', () => {
  const { fetchSiteByUsernameAndParam, fetchSiteAndPages } = require('@/lib/seo');

  it('knows the published site', async () => {
    expect(await fetchSiteByUsernameAndParam('ann', 'anncuts')).toMatchObject({ id: 'live', userId: 'ann' });
    expect((await fetchSiteAndPages('ann', 'Ann Cuts')).pages).toHaveLength(3);
  });

  it('knows nothing of a draft', async () => {
    expect(await fetchSiteByUsernameAndParam('ann', 'secret')).toBe(null);
  });
});

it('turns an address into the site it belongs to', async () => {
  const { GET: lookup } = require('@/app/api/subdomain-lookup/route');
  const at = async (name) => (await (await lookup(call(`/api/subdomain-lookup?subdomain=${name}`))).json()).mapping;
  expect(await at('AnnCuts')).toEqual({ username: 'ann', site: 'anncuts', siteId: 'live', userId: 'ann' });
  expect(await at('nowhere')).toBe(null);
});

describe('what a shopper is offered', () => {
  const { GET: account } = require('@/app/api/connect/stripe/account/route');
  const offered = async (siteId) => (await account(call(`/api/connect/stripe/account?userId=ann&siteId=${siteId}`))).json();

  it("is the seller's own choice", async () => {
    await db.doc('stripe_connect/ann').set({ accountId: 'acct_1' });
    await db.doc('users/ann/sites/both').set(site({ paymentProviders: { stripe: true, paypal: false } }));
    expect(await offered('both')).toEqual({ connected: true, accepts: { stripe: true, paypal: false } });
    expect(await offered('live')).toEqual({ connected: true, accepts: { stripe: true, paypal: false } });
    expect(await offered('draft')).toEqual({ connected: true, accepts: { stripe: false, paypal: false } });
    expect(await offered('nowhere')).toEqual({ connected: true, accepts: { stripe: false, paypal: false } });
  });

  it('is card payments for a seller who never touched the switch', async () => {
    await db.doc('stripe_connect/ann').set({ accountId: 'acct_1' });
    await db.doc('users/ann/sites/fresh').set(site({}));
    await db.doc('users/ann/sites/off').set(site({ paymentProviders: { stripe: false } }));
    expect((await offered('fresh')).accepts.stripe).toBe(true);
    expect((await offered('off')).accepts.stripe).toBe(false);
  });

  it('is nothing until the seller can be paid', async () => {
    expect(await offered('live')).toEqual({ connected: false, accepts: { stripe: false, paypal: false } });
  });
});
