import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';
import { resetStripe, stripeState } from '../support/fakeStripe';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('@/lib/rateLimit', () => ({ rateLimit: async () => ({}) }));
jest.mock('stripe', () => jest.requireActual('../support/fakeStripe'));

const firebase = require('@/lib/firebaseAdmin');
const routes = {
  cancel: require('@/app/api/cart/cancel-order/route'),
  fulfill: require('@/app/api/cart/fulfill-order/route'),
  refund: require('@/app/api/cart/refund/route'),
  status: require('@/app/api/cart/update-order-status/route'),
  reap: require('@/app/api/cart/reap-reservations/route'),
  webhook: require('@/app/api/stripe/webhook/route')
};

const ORDER = 'users/ann/orders/o1';
const order = () => firebase.adminDb.read(ORDER);
const product = (id) => firebase.adminDb.read(`products/${id}`);
const act = async (name, as, body = {}, headers = {}) => {
  const response = await routes[name].POST(call(`/api/cart/${name}`, { method: 'POST', as, headers, body: { userId: 'ann', orderId: 'o1', ...body } }));
  return { status: response.status, ...(await response.json()) };
};

const seed = (over = {}) => {
  firebase.adminDb = createFakeFirestore({
    [ORDER]: {
      sellerUserId: 'sam', lifecycleStatus: 'paid', status: 'paid', total: 3000, currency: 'USD', paymentAccount: 'acct_sam',
      stripe: { paymentIntent: 'pi_1' }, createdAt: 1000, statusHistory: [],
      items: [{ productId: 'mug', variantId: null, qty: 2 }, { productId: 'shirt', variantId: 'm', qty: 1 }, { productId: 'ebook', variantId: null, qty: 1 }],
      ...over
    },
    'users/ann': {},
    'users/root': { isAdmin: true },
    'products/mug': { userId: 'sam', stock: 5, reserved: 2 },
    'products/shirt': { userId: 'sam', variants: [{ id: 'm', inventory: 4, reserved: 1 }, { id: 'l', inventory: 9 }] },
    'products/ebook': { userId: 'sam', name: 'Ebook' }
  });
};

beforeEach(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_test';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
  process.env.INTERNAL_ADMIN_KEY = 'reaper-key';
  firebase.adminAuth = createFakeAuth();
  resetStripe();
  seed();
});

describe('fulfilling', () => {
  it('lets the seller send the order and takes it out of stock', async () => {
    expect((await act('fulfill', 'sam')).status).toBe(200);
    expect(order().lifecycleStatus).toBe('fulfilled');
    expect(product('mug')).toMatchObject({ stock: 3, reserved: 0 });
    expect(product('shirt').variants).toEqual([{ id: 'm', inventory: 3, reserved: 0 }, { id: 'l', inventory: 9 }]);
  });

  it('leaves a product without a stock count unlimited', async () => {
    await act('fulfill', 'sam');
    expect(product('ebook').stock).toBeUndefined();
  });

  it('takes stock only once when sent twice', async () => {
    await act('fulfill', 'sam');
    expect(await act('fulfill', 'sam')).toMatchObject({ status: 200, alreadyDone: true });
    expect(product('mug').stock).toBe(3);
  });

  it('refuses an order that is not paid', async () => {
    seed({ lifecycleStatus: 'pending_payment' });
    expect((await act('fulfill', 'sam')).status).toBe(409);
    expect(product('mug').stock).toBe(5);
  });
});

describe('refunding', () => {
  it("lets the seller refund from the account that was paid", async () => {
    expect((await act('refund', 'sam', { amount: 1000 })).status).toBe(200);
    expect(stripeState.calls.find((c) => c.name === 'refunds.create')).toMatchObject({
      args: { payment_intent: 'pi_1', amount: 1000 }, options: { stripeAccount: 'acct_sam' }
    });
    expect(order().refundedAmount).toBe(1000);
  });

  it('takes the money back from the seller when the platform charged', async () => {
    seed({ paymentAccount: null });
    await act('refund', 'sam', { amount: 1000 });
    const refund = stripeState.calls.find((c) => c.name === 'refunds.create');
    expect(refund.args.reverse_transfer).toBe(true);
    expect(refund.options?.stripeAccount).toBeUndefined();
  });

  it('never refunds more than was paid', async () => {
    seed({ refundedAmount: 2500 });
    expect((await act('refund', 'sam', { amount: 600 })).status).toBe(409);
    expect(stripeState.calls).toEqual([]);
  });

  it('closes a fully refunded order and frees its stock', async () => {
    await act('refund', 'sam', { amount: 3000 });
    expect(order()).toMatchObject({ lifecycleStatus: 'refunded', refundedAmount: 3000 });
    expect(product('mug').reserved).toBe(0);
    expect(firebase.adminDb.read('sellers/sam/orders/o1')).toMatchObject({ status: 'refunded', refundedAmount: 3000 });
  });

  it('counts a refund once when Stripe reports it before we do', async () => {
    stripeState.onRefund = () => routes.webhook.POST(call('/api/stripe/webhook', {
      method: 'POST', headers: { 'stripe-signature': 'signed-by-stripe' },
      body: { type: 'charge.refunded', account: 'acct_sam', data: { object: { id: 'ch_1', refunded: false, amount_refunded: 1000, metadata: { userId: 'ann', orderId: 'o1' } } } }
    }));
    await act('refund', 'sam', { amount: 1000 });
    expect(order().refundedAmount).toBe(1000);
  });

  it('refunds once when the same request arrives twice', async () => {
    await act('refund', 'sam', { amount: 1000 }, { 'Idempotency-Key': 'k1' });
    await act('refund', 'sam', { amount: 1000 }, { 'Idempotency-Key': 'k1' });
    expect(stripeState.calls.filter((c) => c.name === 'refunds.create')).toHaveLength(1);
  });
});

it.each(['fulfill', 'refund', 'status'])('only the seller can %s an order', async (name) => {
  const before = order();
  for (const as of ['ann', 'mallory']) {
    expect((await act(name, as, { amount: 100, lifecycleStatus: 'fulfilled' })).status).toBe(403);
  }
  expect((await act(name, undefined, { amount: 100 })).status).toBe(401);
  expect(order()).toEqual(before);
  expect(stripeState.calls).toEqual([]);
});

it('lets the seller add a note to an order', async () => {
  expect((await act('status', 'sam', { adjustments: [{ type: 'note', amount: 0, note: 'gift wrap' }] })).status).toBe(200);
  expect(order().adjustments).toMatchObject([{ note: 'gift wrap' }]);
});

describe('cancelling', () => {
  beforeEach(() => seed({ lifecycleStatus: 'pending_payment' }));

  it.each(['ann', 'sam'])('lets %s cancel before payment and frees every line', async (as) => {
    expect((await act('cancel', as)).status).toBe(200);
    expect(order().lifecycleStatus).toBe('canceled');
    expect(product('mug').reserved).toBe(0);
    expect(product('shirt').variants[0].reserved).toBe(0);
  });

  it('refuses a stranger', async () => {
    expect((await act('cancel', 'mallory')).status).toBe(403);
    expect(order().lifecycleStatus).toBe('pending_payment');
  });

  it('refuses once paid', async () => {
    seed();
    expect((await act('cancel', 'ann')).status).toBe(409);
  });

  it("does not answer with somebody else's saved result", async () => {
    await act('cancel', 'ann', {}, { 'Idempotency-Key': 'k1' });
    expect((await act('cancel', 'mallory', {}, { 'Idempotency-Key': 'k1' })).status).toBe(403);
  });
});

describe('clearing abandoned orders', () => {
  beforeEach(() => seed({ lifecycleStatus: 'pending_payment' }));

  it('runs on a schedule with the internal key and frees the stock', async () => {
    expect(await act('reap', undefined, {}, { 'x-admin-key': 'reaper-key' })).toMatchObject({ status: 200, processed: 1 });
    expect(order().lifecycleStatus).toBe('expired');
    expect(product('mug').reserved).toBe(0);
  });

  it('can be run by an admin, and by nobody else', async () => {
    expect((await act('reap', 'ann')).status).toBe(403);
    expect((await act('reap', undefined, {}, { 'x-admin-key': 'guess' })).status).toBe(401);
    delete process.env.INTERNAL_ADMIN_KEY;
    expect((await act('reap', undefined, {}, { 'x-admin-key': '' })).status).toBe(401);
    expect((await act('reap', 'root')).status).toBe(200);
  });
});

describe('a tracking link', () => {
  it('is kept for the buyer and the seller', async () => {
    expect((await act('fulfill', 'sam', { trackingUrl: 'https://track.example/1Z' })).status).toBe(200);
    expect(order().trackingUrl).toBe('https://track.example/1Z');
    expect(firebase.adminDb.read('sellers/sam/orders/o1').trackingUrl).toBe('https://track.example/1Z');
  });

  it('has to be a web address', async () => {
    expect((await act('fulfill', 'sam', { trackingUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect(order().lifecycleStatus).toBe('paid');
  });
});

describe('which orders are abandoned', () => {
  const sweep = () => act('reap', undefined, {}, { 'x-admin-key': 'reaper-key' });

  it('includes a visitor who has no account', async () => {
    const waiting = { sellerUserId: 'sam', lifecycleStatus: 'pending_payment', createdAt: 1000, items: [{ productId: 'mug', variantId: null, qty: 2 }] };
    seed();
    await firebase.adminDb.doc('users/guest_1/orders/o2').set(waiting);
    expect(await sweep()).toMatchObject({ processed: 1 });
    expect(firebase.adminDb.read('users/guest_1/orders/o2').lifecycleStatus).toBe('expired');
  });

  it('leaves an order alone while it can still be paid', async () => {
    seed({ lifecycleStatus: 'pending_payment', payBy: Date.now() + 60000 });
    expect(await sweep()).toMatchObject({ processed: 0 });
    seed({ lifecycleStatus: 'pending_payment', payBy: Date.now() - 1 });
    expect(await sweep()).toMatchObject({ processed: 1 });
  });
});

describe('refunds made in Stripe', () => {
  const refunded = (over) => routes.webhook.POST(call('/api/stripe/webhook', {
    method: 'POST', headers: { 'stripe-signature': 'signed-by-stripe' },
    body: {
      type: 'charge.refunded', account: 'acct_sam',
      data: { object: { id: 'ch_1', metadata: { userId: 'ann', orderId: 'o1' }, ...over } }
    }
  }));

  it('keeps a partly refunded order open', async () => {
    await refunded({ refunded: false, amount_refunded: 500 });
    expect(order()).toMatchObject({ lifecycleStatus: 'paid', refundedAmount: 500 });
  });

  it('closes a fully refunded order and frees its stock', async () => {
    await refunded({ refunded: true, amount_refunded: 3000 });
    expect(order()).toMatchObject({ lifecycleStatus: 'refunded', refundedAmount: 3000 });
    expect(product('mug').reserved).toBe(0);
  });
});
