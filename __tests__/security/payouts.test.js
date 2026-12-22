import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth, ORIGIN } from '../support/http';
import { resetStripe, stripeState } from '../support/fakeStripe';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('stripe', () => jest.requireActual('../support/fakeStripe'));

const firebase = require('@/lib/firebaseAdmin');
const account = require('@/app/api/connect/stripe/account/route');
const disconnect = require('@/app/api/connect/stripe/disconnect/route');
const summary = require('@/app/api/connect/stripe/summary/route');
const stripeStart = require('@/app/api/connect/stripe/oauth/start/route');
const stripeCallback = require('@/app/api/connect/stripe/oauth/callback/route');
const paypalStart = require('@/app/api/connect/paypal/start/route');
const paypalCallback = require('@/app/api/connect/paypal/callback/route');
const paypalStatus = require('@/app/api/connect/paypal/status/route');
const orders = require('@/app/api/seller/orders/route');

const json = async (response) => ({ status: response.status, ...(await response.json()) });

beforeEach(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_test';
  process.env.STRIPE_CONNECT_CLIENT_ID = 'ca_test';
  process.env.PAYPAL_CLIENT_ID = 'pp_id';
  process.env.PAYPAL_CLIENT_SECRET = 'pp_secret';
  process.env.PAYPAL_ENV = 'sandbox';
  firebase.adminAuth = createFakeAuth();
  firebase.adminDb = createFakeFirestore({
    'stripe_connect/sam': { accountId: 'acct_sam', access_token: 'sk_sam' },
    'paypal_connect/sam': { merchantIdInPayPal: 'PP-SAM' },
    'sellers/sam/orders/o1': { createdAt: 100, status: 'paid' },
    'sellers/sam/orders/o2': { createdAt: 200, status: 'paid' },
    'sellers/sam/orders/o3': { createdAt: 300, status: 'pending' }
  });
  resetStripe({
    accounts: { acct_sam: { charges_enabled: true, payouts_enabled: true, email: 'sam@private.test' } },
    oauth: { code_1: { stripe_user_id: 'acct_new', access_token: 'sk_new', scope: 'read_write' } }
  });
});

describe('payout account', () => {
  it('shows a shopper only whether the seller can take payments', async () => {
    const response = await account.GET(call('/api/connect/stripe/account?userId=sam'));
    expect(await json(response)).toEqual({ status: 200, connected: true });
  });

  it('shows another signed-in user no more than a shopper', async () => {
    const response = await account.GET(call('/api/connect/stripe/account?userId=sam', { as: 'bob' }));
    expect(await json(response)).toEqual({ status: 200, connected: true });
  });

  it('shows the seller their own details', async () => {
    const response = await account.GET(call('/api/connect/stripe/account?userId=sam', { as: 'sam' }));
    expect(await json(response)).toMatchObject({ connected: true, accountId: 'acct_sam', email: 'sam@private.test' });
  });

  it("does not let anyone disconnect somebody else's account", async () => {
    const response = await disconnect.POST(call('/api/connect/stripe/disconnect', { method: 'POST', as: 'bob', body: { userId: 'sam' } }));
    expect(response.status).toBe(403);
    expect(firebase.adminDb.read('stripe_connect/sam')).toBeDefined();
    expect(stripeState.calls).toEqual([]);
  });

  it('lets the seller disconnect', async () => {
    const response = await disconnect.POST(call('/api/connect/stripe/disconnect', { method: 'POST', as: 'sam', body: { userId: 'sam' } }));
    expect(response.status).toBe(200);
    expect(firebase.adminDb.read('stripe_connect/sam')).toBeUndefined();
  });

  it('keeps balances private', async () => {
    expect((await summary.GET(call('/api/connect/stripe/summary?userId=sam', { as: 'bob' }))).status).toBe(403);
    expect(await json(await summary.GET(call('/api/connect/stripe/summary?userId=sam', { as: 'sam' })))).toMatchObject({ available: 1000 });
  });

  it('keeps the PayPal merchant id private', async () => {
    expect((await paypalStatus.GET(call('/api/connect/paypal/status?userId=sam', { as: 'bob' }))).status).toBe(403);
  });
});

describe('connecting Stripe', () => {
  const begin = async (as = 'ann', body = { userId: as, returnUrl: '/dashboard?tab=payments' }) => {
    const response = await stripeStart.POST(call('/api/connect/stripe/oauth/start', { method: 'POST', as, body }));
    const { url } = await response.clone().json();
    return { response, state: url && new URL(url).searchParams.get('state'), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  const finish = (state, cookie) => stripeCallback.GET(call(
    `/api/connect/stripe/oauth/callback?${new URLSearchParams({ code: 'code_1', state })}`,
    { headers: cookie ? { cookie } : {} }
  ));

  it("saves the account under the person who started it and returns to their page", async () => {
    const { state, cookie } = await begin();
    const response = await finish(state, cookie);
    expect(firebase.adminDb.read('stripe_connect/ann')).toMatchObject({ accountId: 'acct_new' });
    expect(response.headers.get('location')).toBe(`${ORIGIN}/dashboard?tab=payments&connect=stripe_success`);
  });

  it("cannot be started for somebody else", async () => {
    expect((await begin('bob', { userId: 'sam' })).response.status).toBe(403);
  });

  it("cannot overwrite a seller's payouts with a handwritten state", async () => {
    await finish(JSON.stringify({ userId: 'sam', returnUrl: '/dashboard' }));
    expect(firebase.adminDb.read('stripe_connect/sam')).toMatchObject({ accountId: 'acct_sam' });
    expect(stripeState.calls).toEqual([]);
  });

  it("does not connect a victim who opens the attacker's link", async () => {
    const { state } = await begin('bob');
    await finish(state);
    expect(firebase.adminDb.read('stripe_connect/bob')).toBeUndefined();
  });
});

describe('connecting PayPal', () => {
  let sent;
  beforeEach(() => {
    sent = [];
    jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
      sent.push({ url, options });
      return Response.json(url.endsWith('/token')
        ? { access_token: 'pp_token' }
        : { links: [{ rel: 'action_url', href: 'https://paypal.test/signup' }] });
    });
  });
  afterEach(() => jest.restoreAllMocks());

  const begin = async (as = 'ann') => {
    const response = await paypalStart.POST(call('/api/connect/paypal/start', { method: 'POST', as, body: { userId: as, returnUrl: '/dashboard' } }));
    const { return_url: returnUrl } = JSON.parse(sent[1].options.body).partner_config_override;
    return { returnUrl, cookie: response.headers.get('set-cookie').split(';')[0] };
  };

  it('asks the PayPal API host for the sign-up link', async () => {
    await begin();
    expect(sent[1].url).toBe('https://api-m.sandbox.paypal.com/v2/customer/partner-referrals');
  });

  it('saves the PayPal account of the person who started it', async () => {
    const { returnUrl, cookie } = await begin();
    // PayPal echoes our tracking id as merchantId and adds the account as merchantIdInPayPal.
    const response = await paypalCallback.GET(new Request(`${returnUrl}&merchantId=ann&merchantIdInPayPal=PP-ANN`, { headers: { cookie } }));
    expect(firebase.adminDb.read('paypal_connect/ann')).toMatchObject({ merchantIdInPayPal: 'PP-ANN' });
    expect(response.headers.get('location')).toBe(`${ORIGIN}/dashboard?connect=paypal_success`);
  });

  it("cannot redirect a seller's PayPal payouts with a handwritten link", async () => {
    await paypalCallback.GET(call('/api/connect/paypal/callback?trackingId=sam&merchantIdInPayPal=PP-EVIL'));
    expect(firebase.adminDb.read('paypal_connect/sam')).toMatchObject({ merchantIdInPayPal: 'PP-SAM' });
  });
});

describe('seller orders', () => {
  it("keeps a seller's orders private", async () => {
    expect((await orders.GET(call('/api/seller/orders?sellerUserId=sam', { as: 'bob' }))).status).toBe(403);
  });

  it('can be narrowed to orders in some states', async () => {
    const ask = async (status) => json(await orders.GET(call(`/api/seller/orders?status=${status}`, { as: 'sam' })));
    expect((await ask('paid')).orders.map((o) => o.id)).toEqual(['o2', 'o1']);
    expect((await ask('pending,fulfilled')).orders.map((o) => o.id)).toEqual(['o3']);
    expect((await ask('nonsense')).status).toBe(400);
  });

  it('pages through the orders, newest first', async () => {
    const first = await json(await orders.GET(call('/api/seller/orders?sellerUserId=sam&limit=2', { as: 'sam' })));
    expect(first.orders.map((o) => o.id)).toEqual(['o3', 'o2']);
    const second = await json(await orders.GET(call(`/api/seller/orders?sellerUserId=sam&limit=2&cursor=${first.nextCursor}`, { as: 'sam' })));
    expect(second.orders.map((o) => o.id)).toEqual(['o1']);
  });
});
