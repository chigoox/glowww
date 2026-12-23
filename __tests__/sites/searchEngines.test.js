// What Google and others are told, at our own address and at customers' addresses.
jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('next/headers', () => ({ headers: async () => new Headers({ host: global.askedAt }) }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { newPage } = require('@/lib/sites');
const { findPageByPath } = require('@/lib/pagePaths');
const { default: robots } = require('@/app/robots');
const { default: sitemap } = require('@/app/sitemap');

const site = (fields) => ({ userId: 'ann', isPublished: true, createdAt: new Date(1), ...fields });
const page = (id, fields) => ({ ...newPage({ name: id, content: { ROOT: { props: {} } }, ...fields }), id, createdAt: new Date(1), ...fields });
const PAGES = [page('home', { isHome: true }), page('Prices', {}), page('about', { key: 'about' }), page('team', { key: 'team', parentKey: 'about' }), page('hidden', { seoIndex: false })];

let seed;
beforeEach(() => {
  process.env.PLATFORM_DOMAIN = 'studio.test';
  seed = {
    'users/ann': { username: 'ann' },
    'users/ann/sites/live': site({ name: 'Ann Cuts', subdomain: 'anncuts' }),
    ...Object.fromEntries(PAGES.map((one) => [`users/ann/sites/live/pages/${one.id}`, one])),
    'users/ann/sites/draft': site({ name: 'Draft', subdomain: 'draft', isPublished: false }),
    'users/ann/sites/shy': site({ name: 'Shy', subdomain: 'shy', seoIndex: false }),
    'domains/anncuts.test': { domain: 'anncuts.test', userId: 'ann', siteId: 'live', username: 'ann', site: 'anncuts', status: 'active' }
  };
  firebase.adminDb = createFakeFirestore(seed);
});
afterEach(() => { delete process.env.PLATFORM_DOMAIN; });

const rulesAt = async (host) => {
  global.askedAt = host;
  const { rules, sitemap: map } = await robots();
  return { ...[].concat(rules)[0], map };
};
const mapAt = async (host) => {
  global.askedAt = host;
  return (await sitemap()).map(({ url }) => url);
};

test('our own site may be found, but not the screens behind it', async () => {
  for (const host of ['studio.test', 'www.studio.test', 'STUDIO.test:443']) {
    const { allow, disallow } = await rulesAt(host);
    expect(allow).toBe('/');
    expect(disallow).toEqual(expect.arrayContaining(['/dashboard', '/admin', '/Editor', '/Preview', '/api/']));
  }
  expect(await mapAt('studio.test')).toEqual(['https://studio.test/', 'https://studio.test/templates']);
});

test.each(['anncuts.studio.test', 'anncuts.test'])('a published site at %s may be found, with a map of its pages', async (host) => {
  expect(await rulesAt(host)).toEqual({ userAgent: '*', allow: '/', map: `https://${host}/sitemap.xml` });
  const paths = (await mapAt(host)).map((url) => url.replace(`https://${host}/`, ''));
  expect(paths.map((path) => findPageByPath(PAGES, path)?.id).sort()).toEqual(['Prices', 'about', 'home', 'team']);
});

test.each(['draft.studio.test', 'shy.studio.test', 'nobody.studio.test', 'elsewhere.test'])('%s is kept out', async (host) => {
  expect(await rulesAt(host)).toMatchObject({ disallow: '/' });
  expect(await mapAt(host)).toEqual([]);
});

test('a database hiccup never tells search engines to go away', async () => {
  firebase.adminDb = { collection() { throw new Error('unavailable'); }, collectionGroup() { throw new Error('unavailable'); } };
  await expect(rulesAt('anncuts.test')).rejects.toThrow('unavailable');
});

test('customers’ addresses serve these files instead of looking for a page called that', () => {
  jest.doMock('next/server', () => ({ NextResponse: {} }));
  const { config } = require('@/middleware');
  const goesToSite = (path) => config.matcher.some((one) => new RegExp(`^${one}$`).test(path));
  expect(goesToSite('/robots.txt')).toBe(false);
  expect(goesToSite('/sitemap.xml')).toBe(false);
  expect(goesToSite('/prices')).toBe(true);
  expect(goesToSite('/')).toBe(true);
});
