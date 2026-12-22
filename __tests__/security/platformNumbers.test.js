// The platform admin's screens show what is stored, and nothing made up.
import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('@/lib/googleAnalytics', () => ({ getPlatformAnalyticsBySite: jest.fn() }));
jest.mock('@/lib/vercelDomains', () => ({ detachDomain: jest.fn(async () => {}) }));

const firebase = require('@/lib/firebaseAdmin');
const { getPlatformAnalyticsBySite } = require('@/lib/googleAnalytics');
const metrics = require('@/app/api/admin/platform/metrics/route');
const emailMetrics = require('@/app/api/admin/platform/email-metrics/route');
const timeseries = require('@/app/api/admin/platform/timeseries/route');
const health = require('@/app/api/admin/platform/health/route');
const sites = require('@/app/api/admin/platform/sites/route');
const users = require('@/app/api/admin/platform/users/route');
const exported = require('@/app/api/admin/platform/export/route');

const NOW = Date.UTC(2026, 5, 30, 12);
const daysAgo = (days) => new Date(NOW - days * 24 * 60 * 60 * 1000);
const admin = { tier: 'admin', username: 'boss', createdAt: daysAgo(400) };
const seed = (records = {}) => { firebase.adminDb = createFakeFirestore({ 'users/boss': admin, ...records }); };
const ask = async (route, query = '', { as = 'boss', method = 'GET' } = {}) => {
  const response = await route[method](call(`/api/admin/platform/x?${query}`, { as, method }));
  return { status: response.status, ...(await response.json()) };
};
const download = async (type) => (await exported.GET(call(`/api/admin/platform/export?type=${type}`, { as: 'boss' }))).text();
const FADE_ROOM = { name: 'Fade Room', subdomain: 'fade-room', isPublished: true, createdAt: daysAgo(3), updatedAt: daysAgo(1) };
const ANN = { username: 'ann', displayName: 'Ann', email: 'ann@example.com', createdAt: daysAgo(5) };

beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'queueMicrotask'] });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  firebase.adminAuth = createFakeAuth();
  getPlatformAnalyticsBySite.mockRejectedValue(new Error('not set up'));
  seed();
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('the overview', () => {
  it('counts the sites and people there are', async () => {
    seed({
      'users/ann': ANN,
      'users/ann/sites/s1': FADE_ROOM,
      'users/ann/sites/s2': { name: 'Old', isPublished: false, createdAt: daysAgo(90) },
      'sites/legacy': { name: 'Not a site' }
    });
    expect((await ask(metrics)).metrics).toMatchObject({ totalSites: 2, publishedSites: 1, newSites: 1, totalUsers: 2, newUsers: 1 });
  });

  it('says visits are unknown until Google Analytics is set up', async () => {
    seed({ 'users/ann': ANN, 'users/ann/sites/s1': FADE_ROOM });
    const { metrics: numbers, topSites } = await ask(metrics);
    expect(numbers).toMatchObject({ totalVisitors: null, totalPageViews: null, analyticsSource: null });
    expect(topSites).toEqual([]);
  });

  it('shows visits from Google Analytics, busiest site first', async () => {
    seed({ 'users/ann': ANN, 'users/ann/sites/s1': FADE_ROOM, 'users/ann/sites/s2': { ...FADE_ROOM, name: 'Second Chair' } });
    getPlatformAnalyticsBySite.mockResolvedValue({
      success: true, totalPageViews: 30, totalUsers: 12,
      siteBreakdown: [{ siteId: 's1', pageViews: 10 }, { siteId: 's2', pageViews: 20 }, { siteId: 'gone', pageViews: 99 }]
    });
    const { metrics: numbers, topSites } = await ask(metrics);
    expect(numbers).toMatchObject({ totalVisitors: 12, totalPageViews: 30, analyticsSource: 'google-analytics' });
    expect(topSites.map((s) => [s.name, s.username, s.totalViews])).toEqual([['Second Chair', 'ann', 20], ['Fade Room', 'ann', 10]]);
  });

  it('lists the latest things that happened, newest first', async () => {
    seed({
      'users/ann': ANN,
      'users/ann/sites/s1': FADE_ROOM,
      'emailMessages/m1': { to: 'bob@example.com', subject: 'Hello', status: 'sent', createdAt: daysAgo(1) }
    });
    const { recentActivity } = await ask(metrics);
    expect(recentActivity.map((a) => a.type)).toEqual(['email_sent', 'site_created', 'user_registered', 'user_registered']);
    expect(recentActivity[0].timestamp).toBe(daysAgo(1).toISOString());
  });

  it('says so when the records cannot be read', async () => {
    firebase.adminDb.collectionGroup = () => { throw new Error('down'); };
    expect(await ask(metrics)).toMatchObject({ status: 500, ok: false });
  });
});

describe('email numbers', () => {
  const email = (over) => ({ to: 'bob@example.com', subject: 'Hi', status: 'sent', createdAt: daysAgo(2), ...over });

  it('shows none sent when none were sent', async () => {
    expect((await ask(emailMetrics)).metrics).toEqual({ totalSent: 0, deliveryRate: null, openRate: null, clickRate: null, bounceRate: null });
  });

  it('works out rates from the emails that went out', async () => {
    seed({
      'emailMessages/a': email({ status: 'delivered', openedAt: daysAgo(1), clicksCount: 2 }),
      'emailMessages/b': email({ status: 'delivered' }),
      'emailMessages/c': email({ status: 'bounced' }),
      'emailMessages/d': email(),
      'emailMessages/test': email({ test: true }),
      'emailMessages/waiting': email({ status: 'queued' }),
      'emailMessages/old': email({ createdAt: daysAgo(60) })
    });
    expect((await ask(emailMetrics, 'range=30d')).metrics).toEqual({ totalSent: 4, deliveryRate: 50, openRate: 50, clickRate: 50, bounceRate: 25 });
  });

  it('says whether delivery is being reported at all', async () => {
    const before = process.env.POSTMARK_WEBHOOK_SECRET;
    delete process.env.POSTMARK_WEBHOOK_SECRET;
    expect((await ask(emailMetrics)).reports).toBe(false);
    process.env.POSTMARK_WEBHOOK_SECRET = 'x';
    expect((await ask(emailMetrics)).reports).toBe(true);
    if (before === undefined) delete process.env.POSTMARK_WEBHOOK_SECRET; else process.env.POSTMARK_WEBHOOK_SECRET = before;
  });

  it('counts an opened email as delivered even if no delivery report came', async () => {
    seed({ 'emailMessages/a': email({ openedAt: daysAgo(1) }) });
    expect((await ask(emailMetrics)).metrics).toMatchObject({ deliveryRate: 100, openRate: 100 });
  });
});

describe('day by day', () => {
  it('has one row for each day, with what happened on it', async () => {
    seed({
      'users/ann': ANN,
      'users/ann/sites/s1': FADE_ROOM,
      'emailMessages/a': { status: 'delivered', openedAt: daysAgo(1), createdAt: daysAgo(3) }
    });
    const { series } = await ask(timeseries, 'range=7d');
    expect(series).toHaveLength(8);
    expect(series.find((day) => day.date === '2026-06-27')).toEqual({
      date: '2026-06-27', sites: 1, users: 0, emailsSent: 1, emailsDelivered: 1, emailsOpened: 1, emailsClicked: 0
    });
    expect(series.at(-1)).toMatchObject({ date: '2026-06-30', sites: 0, users: 0 });
  });

  it('says so when the records cannot be read', async () => {
    firebase.adminDb.collectionGroup = () => { throw new Error('down'); };
    expect(await ask(timeseries)).toMatchObject({ status: 500, ok: false });
  });
});

describe('system health', () => {
  const NAMES = ['POSTMARK_TOKEN_PLATFORM_TRANS', 'STRIPE_SECRET_KEY'];
  const before = NAMES.map((name) => process.env[name]);
  afterEach(() => NAMES.forEach((name, i) => (before[i] === undefined ? delete process.env[name] : (process.env[name] = before[i]))));
  const service = async (name) => (await ask(health)).health.services.find((s) => s.name === name);

  it('says which services have been set up, without giving away their keys', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_secret';
    delete process.env.POSTMARK_TOKEN_PLATFORM_TRANS;
    expect(await service('Payments')).toMatchObject({ status: 'ready' });
    expect(await service('Email')).toMatchObject({ status: 'not set up' });
    expect(JSON.stringify(await ask(health))).not.toContain('sk_secret');
  });

  it('asks the database rather than assuming it is well', async () => {
    expect(await service('Database')).toMatchObject({ status: 'ready' });
    const { collection } = firebase.adminDb;
    firebase.adminDb.collection = (name) => (name === 'health' ? { limit: () => ({ get: async () => { throw new Error('down'); } }) } : collection(name));
    expect(await service('Database')).toMatchObject({ status: 'down' });
  });
});

describe('sites and people', () => {
  beforeEach(() => seed({ 'users/ann': ANN, 'users/ann/sites/s1': FADE_ROOM, 'emailMessages/a': { to: 'bob@example.com', subject: '=1+1', status: 'sent', createdAt: daysAgo(2) } }));

  it('lists each site with its owner', async () => {
    const { sites: list } = await ask(sites);
    expect(list).toEqual([expect.objectContaining({ id: 's1', userId: 'ann', name: 'Fade Room', username: 'ann', subdomain: 'fade-room', status: 'published', createdAt: daysAgo(3).toISOString() })]);
  });

  it('counts the sites each person has', async () => {
    const { users: list } = await ask(users);
    expect(list.map((u) => [u.uid, u.siteCount])).toEqual([['ann', 1], ['boss', 0]]);
  });

  it('calls people by the full name they signed up with', async () => {
    seed({ 'users/cal': { username: 'cal1', fullName: 'Cal Owens', email: 'cal@example.com', createdAt: daysAgo(1) } });
    expect((await ask(users)).users.find((u) => u.uid === 'cal').displayName).toBe('Cal Owens');
    expect(await download('users')).toContain('"Cal Owens"');
    expect((await ask(metrics)).recentActivity[0].description).toBe('Cal Owens signed up');
  });

  it('exports sites, people and emails', async () => {
    expect(await download('sites')).toContain('"s1","Fade Room","ann","published"');
    expect(await download('users')).toContain('"ann@example.com"');
    expect(await download('emails')).toContain('"bob@example.com"');
  });

  it('exports text a spreadsheet will not run', async () => {
    expect(await download('emails')).toContain(`"'=1+1"`);
  });

  it('deletes a site for real', async () => {
    expect(await ask(sites, 'userId=ann&siteId=s1', { method: 'DELETE' })).toMatchObject({ status: 200, ok: true });
    expect(firebase.adminDb.read('users/ann/sites/s1')).toBeUndefined();
    expect(await ask(sites, 'userId=ann&siteId=s1', { method: 'DELETE' })).toMatchObject({ status: 404, ok: false });
  });

  it('is for admins only', async () => {
    for (const route of [metrics, emailMetrics, timeseries, health, sites, users]) {
      expect((await ask(route, '', { as: 'ann' })).status).toBe(403);
    }
    expect((await ask(sites, 'userId=ann&siteId=s1', { as: 'ann', method: 'DELETE' })).status).toBe(403);
    expect(firebase.adminDb.read('users/ann/sites/s1')).toBeDefined();
  });
});
