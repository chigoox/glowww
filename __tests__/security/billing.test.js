import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth, ORIGIN } from '../support/http';
import { resetStripe, stripeState } from '../support/fakeStripe';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('stripe', () => jest.requireActual('../support/fakeStripe'));

process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO = 'price_pro';
process.env.NEXT_PUBLIC_STRIPE_PRICE_BUSINESS = 'price_business';

const firebase = require('@/lib/firebaseAdmin');
const subscription = require('@/app/api/stripe/subscription/route');
const portal = require('@/app/api/stripe/create-portal-session/route');
const checkout = require('@/app/api/stripe/create-checkout-session/route');
const webhook = require('@/app/api/stripe/webhook/route');

const json = async (response) => ({ status: response.status, ...(await response.json()) });
const item = (price) => ({ data: [{ price: { id: price, product: 'prod_1' } }] });

beforeEach(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_test';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
  firebase.adminAuth = createFakeAuth({ unverified: { email: 'ann@example.test', email_verified: false } });
  firebase.adminDb = createFakeFirestore({
    'users/ann': { stripe: { customerId: 'cus_ann' } },
    // Anyone can edit their own user record, so this claim proves nothing.
    'users/bob': { stripe: { customerId: 'cus_ann' } }
  });
  resetStripe({
    customers: { cus_ann: { email: 'ann@example.test', metadata: { userId: 'ann' } } },
    subscriptions: { sub_ann: { customer: 'cus_ann', status: 'active', items: item('price_pro') } }
  });
});

const buy = (as, body) => checkout.POST(call('/api/stripe/create-checkout-session', { method: 'POST', as, body }));

describe('plan status', () => {
  it('shows a customer their own plan', async () => {
    const response = await subscription.GET(call('/api/stripe/subscription', { as: 'ann' }));
    expect(await json(response)).toMatchObject({ data: { status: 'active', plan: 'pro' } });
  });

  it.each(['?customerId=cus_ann', '?email=ann@example.test', ''])("does not show somebody else's plan (%s)", async (query) => {
    const response = await subscription.GET(call(`/api/stripe/subscription${query}`, { as: 'bob' }));
    expect(await json(response)).toMatchObject({ data: { status: 'none' } });
  });

  it('does not match a customer by an email the person has not confirmed', async () => {
    stripeState.customers.cus_ann.metadata = {};
    const response = await subscription.GET(call('/api/stripe/subscription', { as: 'unverified' }));
    expect(await json(response)).toMatchObject({ data: { status: 'none' } });
  });

  it('finds an older customer by their confirmed email', async () => {
    stripeState.customers.cus_ann.metadata = {};
    firebase.adminDb = createFakeFirestore({});
    const response = await subscription.GET(call('/api/stripe/subscription', { as: 'ann' }));
    expect(await json(response)).toMatchObject({ data: { status: 'active' } });
  });
});

describe('billing portal', () => {
  const open = (as, body) => portal.POST(call('/api/stripe/create-portal-session', { method: 'POST', as, body }));

  it('opens for the customer and comes back to this site', async () => {
    const response = await open('ann', { returnUrl: 'https://evil.test' });
    expect(await json(response)).toMatchObject({ sessionUrl: 'https://billing.stripe.test/cus_ann' });
    expect(stripeState.calls.at(-1).args.return_url).toBe(`${ORIGIN}/dashboard`);
  });

  it("does not open somebody else's", async () => {
    expect((await open('bob', { customerId: 'cus_ann', email: 'ann@example.test' })).status).toBe(404);
  });
});

describe('buying a plan', () => {
  beforeEach(() => { stripeState.subscriptions = {}; });

  it('charges the real price of the plan and records who bought it', async () => {
    const response = await buy('bob', { planId: 'business', priceData: { unit_amount: 50 } });
    expect(response.status).toBe(200);
    expect(stripeState.sessions[0].params).toMatchObject({
      line_items: [{ price: 'price_business', quantity: 1 }],
      metadata: { userId: 'bob', plan: 'business' },
      subscription_data: { metadata: { userId: 'bob', plan: 'business' } }
    });
  });

  it.each([{ priceId: 'price_cheap' }, { planId: 'free' }, { planId: 'admin' }, { priceData: { unit_amount: 50 } }])('refuses %j', async (body) => {
    expect((await buy('bob', body)).status).toBe(400);
    expect(stripeState.sessions).toEqual([]);
  });

  it('sends someone who already pays to the billing portal instead of charging twice', async () => {
    stripeState.subscriptions.sub_ann = { customer: 'cus_ann', status: 'active', items: item('price_pro') };
    const response = await buy('ann', { planId: 'business' });
    expect(await json(response)).toMatchObject({ sessionUrl: 'https://billing.stripe.test/cus_ann' });
    expect(stripeState.sessions).toEqual([]);
  });
});

describe('news from Stripe', () => {
  const deliver = (event, signature = 'signed-by-stripe') => webhook.POST(call('/api/stripe/webhook', {
    method: 'POST', body: event, headers: { 'stripe-signature': signature }
  }));
  const changed = (over = {}, event = {}) => deliver({
    type: 'customer.subscription.updated',
    data: { object: { id: 'sub_1', customer: 'cus_ann', status: 'active', metadata: { userId: 'ann' }, items: item('price_pro'), ...over } },
    ...event
  });
  const tier = () => firebase.adminDb.read('users/ann').subscriptionTier;

  it.each([
    ['price_pro', 'active', 'pro'],
    ['price_business', 'active', 'business'],
    ['price_business', 'trialing', 'business'],
    ['price_pro', 'past_due', 'pro'],
    ['price_pro', 'unpaid', 'free'],
    ['price_pro', 'canceled', 'free'],
    ['price_pro', 'incomplete', 'free']
  ])('a %s subscription that is %s gives the %s plan', async (price, status, plan) => {
    await changed({ items: item(price), status });
    expect(tier()).toBe(plan);
  });

  it('ends the plan when the subscription is deleted', async () => {
    await changed({ status: 'canceled' }, { type: 'customer.subscription.deleted' });
    expect(tier()).toBe('free');
  });

  it('finds the person through the customer when the subscription does not name them', async () => {
    await changed({ metadata: {} });
    expect(tier()).toBe('pro');
  });

  it('gives no plan for a subscription sold inside a seller\'s own Stripe account', async () => {
    await changed({}, { account: 'acct_bob' });
    await deliver({
      type: 'checkout.session.completed',
      account: 'acct_bob',
      data: { object: { id: 'cs_1', customer: 'cus_x', payment_status: 'paid', metadata: { userId: 'ann' } } }
    });
    expect(tier()).toBeUndefined();
  });

  it('ignores a message Stripe did not sign', async () => {
    expect((await deliver({ type: 'customer.subscription.updated' }, 'forged')).status).toBe(400);
  });
});
