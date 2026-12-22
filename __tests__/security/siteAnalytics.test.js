jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

// Answers with this site's numbers when asked about it, and with everyone's
// numbers (9999) when a report is not narrowed to the site.
let siteReportsWork;
jest.mock('@google-analytics/data', () => ({
  BetaAnalyticsDataClient: class {
    async runReport(request) {
      const asked = JSON.stringify(request.dimensionFilter || {});
      const narrowed = asked.includes('"ann"') && asked.includes('"My Shop"');
      if (narrowed && !siteReportsWork) throw new Error('Unknown dimension');
      const value = narrowed ? '12' : '9999';
      return [{ rows: [{
        dimensionValues: [{ value: 'x' }],
        metricValues: (request.metrics || []).map(() => ({ value }))
      }] }];
    }
  }
}));
Object.assign(process.env, { GA_PROPERTY_ID: '1', GA_SA_CLIENT_EMAIL: 'ga@test', GA_SA_PRIVATE_KEY: 'k' });

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const { GET } = require('@/app/api/sites/[username]/[site]/analytics/summary/route');
const collect = require('@/app/api/sites/[username]/[site]/analytics/collect/route');

beforeEach(() => {
  siteReportsWork = true;
  firebase.adminDb = createFakeFirestore({
    'users/ann': { username: 'ann' }, 'users/ann/sites/s1': { name: 'My Shop', subdomain: 'my-shop' }, 'users/bob': { username: 'bob' }, 'users/root': { username: 'root', tier: 'admin' }
  });
  firebase.adminAuth = createFakeAuth({});
  for (const level of ['log', 'error']) jest.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const summary = (as, username = 'ann', site = 'My Shop') => GET(call('/api/sites/x/y/analytics/summary', { as }), {
  params: Promise.resolve({ username, site })
});

it('shows visitor numbers only to the owner and admins', async () => {
  expect((await summary('ann')).status).toBe(200);
  expect((await summary('ann', 'Ann')).status).toBe(200);
  expect((await summary('root')).status).toBe(200);
  expect((await summary('bob')).status).toBe(403);
});

it('does not let someone in by taking the same username', async () => {
  await firebase.adminDb.doc('users/eve').set({ username: 'ann' });
  expect((await summary('eve')).status).toBe(403);
});

it('counts only this site, never the whole platform', async () => {
  const data = await (await summary('ann')).json();
  expect(data).toMatchObject({ totalViews: 12, kpis: { sessions: 12 }, pages: [{ views: 12 }], devices: [{ views: 12 }] });
  siteReportsWork = false;
  expect(JSON.stringify(await (await summary('ann')).json())).not.toContain('9999');
});

it('takes a visit quietly when Google Analytics is not set up', async () => {
  const visit = await collect.POST(call('/api/sites/ann/shop/analytics/collect', { method: 'POST', body: { eventName: 'page_view' } }), {
    params: Promise.resolve({ username: 'ann', site: 'shop' })
  });
  expect(visit.status).toBe(200);
  expect(await visit.json()).toEqual({ ok: true, recorded: false });
});

it('finds the visits by web address too, though they are recorded under the site name', async () => {
  expect((await (await summary('ann', 'ann', 'my-shop')).json()).totalViews).toBe(12);
});

it('says so, without failing, when visitor numbers are not set up', async () => {
  const id = process.env.GA_PROPERTY_ID; delete process.env.GA_PROPERTY_ID;
  const answer = await summary('ann'); process.env.GA_PROPERTY_ID = id;
  expect(answer.status).toBe(200);
  expect(await answer.json()).toMatchObject({ ok: false, code: 'NOT_SET_UP' });
});
