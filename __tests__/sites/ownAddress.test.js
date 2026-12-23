// A customer's own address (their domain, or their name in front of ours) opens their site.
import { NextRequest } from 'next/server';

const answers = { '/api/domain-lookup?domain=faderoom.com': 'faderoom', '/api/subdomain-lookup?subdomain=faderoom': 'faderoom' };
let middleware;

beforeAll(async () => {
  process.env.PLATFORM_DOMAIN = 'studio.test';
  process.env.VERCEL_URL = 'studio-build-123.vercel.app';
  ({ middleware } = await import('@/middleware'));
});
beforeEach(() => {
  jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
    const site = answers[String(url).replace('https://studio.test', '')];
    return Response.json({ ok: true, mapping: site ? { username: 'ann', site, siteId: 'live', userId: 'ann' } : null });
  });
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => { delete process.env.PLATFORM_DOMAIN; delete process.env.VERCEL_URL; });

const open = async (host, path = '/', headers = {}) => {
  const answer = await middleware(new NextRequest(`https://${host}${path}`, { headers: { host, ...headers } }));
  return {
    shows: answer.headers.get('x-middleware-rewrite')?.replace(/^https:\/\/[^/]+/, '') ?? null,
    own: answer.headers.get('x-middleware-request-x-own-address'),
    changed: answer.headers.get('x-middleware-override-headers')?.split(',') ?? null,
    answer
  };
};

test.each([['faderoom.com'], ['faderoom.studio.test']])('%s opens the site, and tells the page it is on its own address', async (host) => {
  expect(await open(host, '/prices')).toMatchObject({ shows: '/u/ann/faderoom/prices', own: '1' });
});

test('one question finds the site, asked at our own address and not at a build of it that may want a password', async () => {
  for (const host of ['faderoom.com', 'faderoom.studio.test', 'nobody.example']) await open(host);
  expect(fetch.mock.calls.map(([url]) => String(url))).toEqual([
    'https://studio.test/api/domain-lookup?domain=faderoom.com', 'https://studio.test/api/subdomain-lookup?subdomain=faderoom',
    'https://studio.test/api/domain-lookup?domain=nobody.example'
  ]);
});

test('names we keep for ourselves are not looked up', async () => {
  expect(await open('www.studio.test')).toMatchObject({ shows: null });
  expect(fetch).not.toHaveBeenCalled();
});

test('before our address is set up, both kinds of name are still tried', async () => {
  jest.resetModules();
  delete process.env.PLATFORM_DOMAIN;
  const { middleware: early } = await import('@/middleware');
  await early(new NextRequest('https://faderoom.early.test/', { headers: { host: 'faderoom.early.test' } }));
  expect(fetch.mock.calls.map(([url]) => String(url))).toEqual(expect.arrayContaining([
    'https://early.test/api/domain-lookup?domain=faderoom.early.test', 'https://early.test/api/subdomain-lookup?subdomain=faderoom'
  ]));
  process.env.PLATFORM_DOMAIN = 'studio.test';
});

test('works on a developer\'s own machine too, where our address has no dot in it', async () => {
  jest.resetModules();
  process.env.PLATFORM_DOMAIN = 'localhost:3000';
  const { middleware: local } = await import('@/middleware');
  await local(new NextRequest('http://faderoom.localhost:3000/', { headers: { host: 'faderoom.localhost:3000' } }));
  expect(fetch.mock.calls.map(([url]) => String(url))).toEqual(['http://localhost:3000/api/subdomain-lookup?subdomain=faderoom']);
  process.env.PLATFORM_DOMAIN = 'studio.test';
});

test('the main address is left alone', async () => {
  expect(await open('studio.test', '/dashboard')).toMatchObject({ shows: null, own: null });
});

test('nobody can claim to be on their own address by saying so', async () => {
  const { own, changed } = await open('studio.test', '/u/ann/faderoom', { 'x-own-address': '1' });
  expect(own).toBeNull();
  expect(changed).not.toContain('x-own-address');
  expect((await open('unknown.example', '/', { 'x-own-address': '1' })).changed).not.toContain('x-own-address');
});

test("visitors are not sent the owner's account number", async () => {
  expect([...(await open('faderoom.studio.test')).answer.headers.keys()].filter((name) => name.startsWith('x-glow'))).toEqual([]);
});
