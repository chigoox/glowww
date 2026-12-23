// Every server route refuses a visitor who is not signed in, unless it is listed
// here as meant for the public. A new route fails this test until it checks who
// is asking or is added to the list on purpose.
import fs from 'fs';
import path from 'path';

process.env.OPENAI_API_KEY = 'placeholder';
process.env.STRIPE_SECRET_KEY = 'sk_test_placeholder';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null, auth: null }));
jest.mock('stripe', () => jest.requireActual('../support/fakeStripe'));
jest.mock('@/lib/rateLimit', () => ({ rateLimit: async () => ({}) }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');

const PUBLIC = {
  // Visitors to a published site.
  'GET domain-lookup': 'finds the site for a web address',
  'GET public/site': 'shows a published site to visitors',
  'GET subdomain-lookup': 'finds the site for a web address',
  'GET subdomain-available': 'says whether an address is free',
  'GET account/username': 'says whether a username is free, for the sign-up form',
  'POST account/sign-in': 'is how someone signs in',
  'POST forms': 'sends a contact form to the owner of a site',
  'POST sites/[username]/[site]/analytics/collect': 'counts a visit',
  'POST cart/validate': 'checks prices before anyone signs in',
  'POST cart/estimate': 'adds up a cart before anyone signs in',
  'GET connect/stripe/account': 'says only whether a shop can take payment',
  'GET connect/config': 'says which payment methods are switched on',
  'GET email/unsubscribe': 'follows the signed link in an email',
  'POST email/unsubscribe': 'follows the signed link in an email',
  // Other companies, checked by signature or signed state instead of a login.
  'POST stripe/webhook': 'Stripe signs it',
  'POST email/events': 'the email provider sends a secret',
  'POST email/inbound': 'the email provider sends a secret',
  'GET connect/stripe/oauth/callback': 'carries a signed state',
  'GET connect/paypal/callback': 'carries a signed state',
  // Not built yet, so it refuses everyone.
  'POST paypal/create-order': 'always says it is unavailable',
  'POST paypal/capture-order': 'always says it is unavailable',
  // Browsing the template gallery.
  'GET collections': 'the template gallery',
  'GET collections/[id]': 'the template gallery',
  'GET templates': 'the template gallery',
  'GET gallery': 'the template gallery',
};

const API = path.join(process.cwd(), 'app/api');
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

const routes = fs.readdirSync(API, { recursive: true })
  .filter((file) => /(^|\/)route\.(js|ts)$/.test(file) && fs.statSync(path.join(API, file)).size > 0)
  .flatMap((file) => {
    const name = path.dirname(file);
    const source = fs.readFileSync(path.join(API, file), 'utf8');
    return METHODS
      .filter((method) => new RegExp(`export (async )?(function|const) ${method}\\b`).test(source))
      .map((method) => [`${method} ${name}`, method, name, file]);
  });

beforeEach(() => {
  firebase.adminDb = createFakeFirestore({ 'users/ann': { tier: 'free' }, 'users/ann/sites/s1': { name: 'Ann' } });
  firebase.adminAuth = createFakeAuth({});
  firebase.auth = firebase.adminAuth;
  for (const level of ['log', 'warn', 'error', 'debug', 'info']) jest.spyOn(console, level).mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

const send = (method, name, file, token) => {
  const query = method === 'GET' || method === 'DELETE' ? '?userId=ann&siteId=s1&id=s1' : '';
  const params = Object.fromEntries([...name.matchAll(/\[(\w+)\]/g)].map(([, key]) => [key, 's1']));
  return require(path.join(API, file))[method](
    call(`/api/${name}${query}`, {
      method,
      body: ['GET', 'OPTIONS'].includes(method) ? undefined : { userId: 'ann', siteId: 's1', id: 's1' },
      headers: token ? { authorization: `Bearer ${token}` } : {}
    }),
    { params: Promise.resolve(params) }
  );
};

const guarded = routes.filter(([key]) => !(key in PUBLIC));

it.each(guarded)('%s refuses a visitor with no login', async (_, method, name, file) => {
  expect([401, 403]).toContain((await send(method, name, file)).status);
});

it.each(guarded)('%s refuses a made-up login', async (_, method, name, file) => {
  expect([401, 403]).toContain((await send(method, name, file, 'made-up')).status);
});

// Pages that show or change other people's data are for admins alone.
const ADMIN = /^\w+ (admin\/(?!setup)|analytics\/dashboard|test\/|demo\/)|^(POST|PUT|DELETE) collections/;
const adminOnly = routes.filter(([key]) => ADMIN.test(key));

it.each(adminOnly)('%s refuses a signed-in customer', async (_, method, name, file) => {
  expect((await send(method, name, file, 'token-ann')).status).toBe(403);
});

it.each(adminOnly)('%s lets an admin in', async (_, method, name, file) => {
  firebase.adminDb = createFakeFirestore({ 'users/root': { tier: 'admin' }, 'users/ann': { tier: 'free' } });
  expect([401, 403]).not.toContain((await send(method, name, file, 'token-root')).status);
});

it('lists only routes that exist', () => {
  const real = new Set(routes.map(([key]) => key));
  expect(Object.keys(PUBLIC).filter((key) => !real.has(key))).toEqual([]);
});
