// What a seller earned, read from their own Stripe account.
import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';
import { resetStripe, stripeState } from '../support/fakeStripe';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('stripe', () => jest.requireActual('../support/fakeStripe'));

const firebase = require('@/lib/firebaseAdmin');
const { GET } = require('@/app/api/connect/stripe/metrics/route');

const now = Math.floor(Date.now() / 1000);
const move = (type, amount, fee = 0, over = {}) => ({ type, amount, fee, net: amount - fee, currency: 'usd', created: now - 60, ...over });
const ask = async (query = 'userId=sam', as = 'sam') => {
  const response = await GET(call(`/api/connect/stripe/metrics?${query}`, { as }));
  return { status: response.status, ...(await response.json()) };
};

beforeEach(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_platform';
  jest.spyOn(console, 'error').mockImplementation(() => {});
  firebase.adminAuth = createFakeAuth();
  firebase.adminDb = createFakeFirestore({
    'stripe_connect/sam': { accountId: 'acct_sam', access_token: 'sk_sam' },
    'stripe_connect/bob': { accountId: 'acct_bob' }
  });
  resetStripe();
});
afterEach(() => jest.restoreAllMocks());

it('does not count money sent to the bank as money lost', async () => {
  stripeState.movements = [move('charge', 10000, 320), move('refund', -2000), move('payout', -7000)];
  expect(await ask()).toMatchObject({
    status: 200, connected: true,
    sales: { USD: 10000 }, refunds: { USD: 2000 }, earned: { USD: 7680 }, payouts: { USD: 7000 }
  });
});

it('takes a payout that bounced back off the total', async () => {
  stripeState.movements = [move('payout', -7000), move('payout_failure', 7000)];
  expect(await ask()).toMatchObject({ payouts: { USD: 0 }, earned: {} });
});

it('keeps each currency apart', async () => {
  stripeState.movements = [move('charge', 10000), move('payment', 500, 0, { currency: 'eur' })];
  expect(await ask()).toMatchObject({ sales: { USD: 10000, EUR: 500 } });
});

it('counts only the days asked for', async () => {
  stripeState.movements = [move('charge', 100), move('charge', 900, 0, { created: now - 20 * 86400 })];
  expect(await ask('userId=sam&days=7')).toMatchObject({ days: 7, sales: { USD: 100 } });
  expect(await ask('userId=sam&days=12345')).toMatchObject({ days: 30, sales: { USD: 1000 } });
});

it("reads the seller's account and not the platform's", async () => {
  await ask();
  await ask('userId=bob', 'bob');
  const [sam, bob] = stripeState.calls;
  expect(sam.key).toBe('sk_sam');
  expect(bob).toMatchObject({ key: 'sk_platform', args: { stripeAccount: 'acct_bob' } });
});

it('says when no account is connected', async () => {
  expect(await ask('userId=ann', 'ann')).toEqual({ status: 200, connected: false });
});

it('shows nobody else the numbers', async () => {
  expect((await ask('userId=sam', 'bob')).status).toBe(403);
});

it('says when Stripe itself does not answer', async () => {
  stripeState.down = true;
  expect(await ask()).toMatchObject({ status: 502, error: 'Stripe did not answer. Try again in a minute.' });
});
