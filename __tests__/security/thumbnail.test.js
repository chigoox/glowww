jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null, adminStorage: null }));
jest.mock('@sparticuz/chromium', () => ({ __esModule: true, default: { args: [], headless: true, executablePath: async () => '/chrome' } }));
jest.mock('puppeteer-core', () => {
  const visited = [];
  const page = {
    setViewport: async () => {}, waitForSelector: async () => ({}), evaluate: async () => 10,
    goto: async (url) => { visited.push(url); }, screenshot: async () => 'cGljdHVyZQ=='
  };
  return { __esModule: true, default: { launch: async () => ({ newPage: async () => page, close: async () => {} }) }, visited };
});

const firebase = require('@/lib/firebaseAdmin');
const { visited } = require('puppeteer-core');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth, ORIGIN } = require('../support/http');
const thumbnail = require('@/app/api/thumbnail/route');

const realFetch = global.fetch;
beforeEach(() => {
  visited.length = 0;
  global.fetch = async () => new Response('<main>hi</main>');
  firebase.adminDb = createFakeFirestore({
    'users/ann': { username: 'ann' },
    'users/ann/sites/s1': { name: 'My Shop', subdomain: 'annshop' },
    'users/ann/sites/s2': { name: 'Cut & Go', thumbnailUrl: 'https://img.test/a.png', thumbnailUpdatedAt: new Date() },
    'users/ann/sites/s3': { name: 'New' }
  });
  firebase.adminAuth = createFakeAuth({});
});
afterEach(() => { global.fetch = realFetch; });

const take = (as, body, headers) => thumbnail.POST(call('/api/thumbnail?nocache=1', { method: 'POST', as, body, headers }));

it('takes a picture only for the owner of the site', async () => {
  expect((await take(undefined, { siteId: 's1' })).status).toBe(401);
  expect((await take('bob', { siteId: 's1', userId: 'ann', username: 'ann', siteName: 'annshop' })).status).toBe(403);
  expect(visited).toEqual([]);
  const response = await take('ann', { siteId: 's1' });
  expect(response.status).toBe(200);
  expect((await response.json()).thumbnail).toMatch(/^data:image\/png/);
});

it('only ever opens the site itself, whatever address the browser sends', async () => {
  await take('ann', {
    siteId: 's1', username: '../../admin', siteName: '@evil.test', pageKey: '../../../api/secret'
  }, { origin: 'http://169.254.169.254', host: 'evil.test' });
  expect(visited).toHaveLength(1);
  expect(visited[0].startsWith(`${ORIGIN}/u/ann/annshop`)).toBe(true);
  expect(new URL(visited[0]).pathname).not.toContain('/api/');
});

it('says whether a saved picture exists', async () => {
  const check = (as, siteId) => thumbnail.HEAD(call(`/api/thumbnail?siteId=${siteId}`, { method: 'HEAD', as }));
  expect((await check('ann', 's2')).status).toBe(200);
  expect((await check('ann', 's3')).status).toBe(404);
  expect((await check('bob', 's2')).status).toBe(403);
});
