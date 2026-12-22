import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';
import { resetStripe, stripeState } from '../support/fakeStripe';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('@/lib/rateLimit', () => ({ rateLimit: async () => ({}) }));
jest.mock('stripe', () => jest.requireActual('../support/fakeStripe'));

const firebase = require('@/lib/firebaseAdmin');
const validateCart = require('@/app/api/cart/validate/route');
const createOrder = require('@/app/api/cart/create-order/route');
const checkout = require('@/app/api/stripe/cart-checkout/route');
const webhook = require('@/app/api/stripe/webhook/route');
const sync = require('@/app/api/cart/sync/route');
const heartbeat = require('@/app/api/cart/heartbeat/route');

const json = async (response) => ({ status: response.status, ...(await response.json()) });
const post = (route, path, as, body, headers) => route.POST(call(path, { method: 'POST', as, body, headers })).then(json);
const line = (productId, qty = 1, over = {}) => ({ productId, qty, price: 1, ...over });
const order = (body, as = 'ann') => post(createOrder, '/api/cart/create-order', as, { userId: as, sellerUserId: 'sam', items: [line('mug')], ...body });
const pay = (orderId, as = 'ann') => post(checkout, '/api/stripe/cart-checkout', as, { meta: { orderId }, items: [{ name: 'x', amount: 1, qty: 1 }] });
const deliver = async (type, object, account) => (await webhook.POST(call('/api/stripe/webhook', {
  method: 'POST', body: { type, account, data: { object } }, headers: { 'stripe-signature': 'signed-by-stripe' }
}))).status;

beforeEach(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_test';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
  firebase.adminAuth = createFakeAuth();
  firebase.adminDb = createFakeFirestore({
    'stripe_connect/sam': { accountId: 'acct_sam' },
    'products/mug': { userId: 'sam', name: 'Mug', price: 12.5, stock: 5 },
    'products/pen': { userId: 'sam', name: 'Pen', metadata: { price: '3' }, stock: 5 },
    'products/shirt': { userId: 'sam', name: 'Shirt', hasVariants: true, variants: [{ id: 'm', title: 'M', price: 20, stock: 2 }] },
    'products/hat': { userId: 'tom', name: 'Hat', price: 9 },
    'users/sam/discounts/global': { discountCodes: [{ code: 'TEN', type: 'Percent', amount: 10 }] },
    'users/ann/discounts/global': { discountCodes: [{ code: 'FREE', type: 'Percent', amount: 100 }] }
  });
  resetStripe();
});

describe('making an order', () => {
  it("uses the shop's prices, not the browser's", async () => {
    const result = await order({ items: [line('mug', 2), line('pen'), line('shirt', 1, { variantId: 'm' })] });
    expect(result).toMatchObject({ status: 200, subtotal: 2500 + 300 + 2000, total: 4800 });
    expect(firebase.adminDb.read('products/mug').reserved).toBe(2);
    expect(firebase.adminDb.read('products/shirt').variants[0].reserved).toBe(1);
  });

  it('takes the seller from the product', async () => {
    const { orderId } = await order({ sellerUserId: 'mallory' });
    expect(firebase.adminDb.read(`users/ann/orders/${orderId}`).sellerUserId).toBe('sam');
    expect(firebase.adminDb.read(`sellers/sam/orders/${orderId}`)).toMatchObject({ userId: 'ann', total: 1250 });
  });

  it("honours the seller's codes and nobody else's", async () => {
    expect(await order({ discounts: [{ code: 'TEN' }] })).toMatchObject({ discountAmount: 125, total: 1125 });
    expect(await order({ discounts: [{ code: 'FREE', type: 'Percent', amount: 100 }] })).toMatchObject({ discountAmount: 0, total: 1250 });
  });

  it('refuses one order across two sellers', async () => {
    expect((await order({ items: [line('mug'), line('hat')] })).status).toBe(409);
    expect(firebase.adminDb.read('products/mug').reserved).toBeUndefined();
  });

  it('never sells more than is in stock', async () => {
    const result = await order({ items: [line('shirt', 5, { variantId: 'm' })] });
    expect(result).toMatchObject({ subtotal: 4000, stockAdjustments: [{ fromQty: 5, toQty: 2 }] });
    expect((await order({ items: [line('shirt', 1, { variantId: 'm' })] })).status).toBe(409);
  });

  it('counts the same product on two lines against one stock', async () => {
    const result = await order({ items: [line('mug', 3), line('mug', 3)] });
    expect(result.subtotal).toBe(5 * 1250);
    expect(firebase.adminDb.read('products/mug').reserved).toBe(5);
  });
});

describe('products saved from the product form', () => {
  const shop = (id, product) => firebase.adminDb.doc(`products/${id}`).set({ userId: 'sam', name: id, metadata: { price: 10 }, ...product });
  const sizes = [{ id: 's', title: 'S', price: 10, quantity: 1, active: true }, { id: 'l', title: 'L', price: 12, quantity: 4, active: false }];

  it('sells no more than the owner said was left', async () => {
    await shop('oil', { trackQuantity: true, quantity: 3 });
    expect(await order({ items: [line('oil', 5)] })).toMatchObject({ subtotal: 3000, stockAdjustments: [{ fromQty: 5, toQty: 3 }] });
    expect((await order({ items: [line('oil')] })).status).toBe(409);
  });

  it('counts each variant on its own', async () => {
    await shop('tee', { trackQuantity: true, quantity: 0, hasVariants: true, variants: sizes });
    expect(await order({ items: [line('tee', 2, { variantId: 's' })] })).toMatchObject({ subtotal: 1000 });
  });

  it('takes sold items off the count', async () => {
    await shop('oil', { trackQuantity: true, quantity: 3 });
    const { orderId } = await order({ items: [line('oil', 2)] });
    await pay(orderId);
    await deliver('checkout.session.completed', { id: 'cs_1', payment_intent: 'pi_1', payment_status: 'paid', metadata: { userId: 'ann', orderId } }, 'acct_sam');
    firebase.adminDb.read(`users/ann/orders/${orderId}`);
    const { quantity, reserved } = firebase.adminDb.read('products/oil');
    expect(quantity - reserved).toBe(1);
  });

  it('sells any number when stock is not counted', async () => {
    await shop('ebook', { trackQuantity: false, quantity: 0 });
    expect(await order({ items: [line('ebook', 5)] })).toMatchObject({ status: 200, subtotal: 5000, stockAdjustments: [] });
  });

  it('sells a product nobody ever set stock on', async () => {
    await shop('comb', {});
    const { status, orderId } = await order({ items: [line('comb')] });
    expect(status).toBe(200);
    await pay(orderId);
    await deliver('checkout.session.completed', { id: 'cs_2', payment_intent: 'pi_2', payment_status: 'paid', metadata: { userId: 'ann', orderId } }, 'acct_sam');
    expect(firebase.adminDb.read(`users/ann/orders/${orderId}`).lifecycleStatus).toBe('paid');
  });

  it('does not sell what the owner took off sale', async () => {
    await shop('draft', { active: false });
    await shop('tee', { hasVariants: true, variants: sizes });
    expect((await order({ items: [line('draft')] })).status).toBe(409);
    expect((await order({ items: [line('tee', 1, { variantId: 'l' })] })).status).toBe(409);
  });

  it('does not sell a product with sizes until one is chosen', async () => {
    await shop('tee', { hasVariants: true, variants: sizes });
    expect((await order({ items: [line('tee')] })).status).toBe(409);
  });
});

it('shows the same prices and codes in the cart check as in the order', async () => {
  const result = await post(validateCart, '/api/cart/validate', undefined, {
    userId: 'ann', items: [line('mug', 2)], discounts: [{ code: 'TEN' }, { code: 'FREE' }]
  });
  expect(result).toMatchObject({ subtotal: 2500, discountAmount: 250, total: 2250, rejected: [{ code: 'FREE' }] });
});

describe('paying', () => {
  it('charges what the order says, on the seller\'s account', async () => {
    const { orderId } = await order({ items: [line('mug', 2)], discounts: [{ code: 'TEN' }] });
    expect(await pay(orderId)).toMatchObject({ status: 200, url: 'https://checkout.stripe.test/session' });
    const [{ params, options }] = stripeState.sessions;
    expect(params.line_items).toMatchObject([{ quantity: 2, price_data: { currency: 'usd', unit_amount: 1250, product_data: { name: 'Mug' } } }]);
    expect(params.discounts).toHaveLength(1);
    expect(stripeState.calls.find((c) => c.name === 'coupons.create').args).toMatchObject({ amount_off: 250, currency: 'usd', duration: 'once' });
    expect(params.metadata).toMatchObject({ userId: 'ann', orderId, sellerUserId: 'sam' });
    expect(params.payment_intent_data.metadata).toMatchObject({ userId: 'ann', orderId });
    expect(options).toEqual({ stripeAccount: 'acct_sam' });
  });

  it("cannot pay for somebody else's order", async () => {
    const { orderId } = await order();
    expect((await pay(orderId, 'bob')).status).toBe(404);
  });

  it('will not start a payment the seller cannot receive', async () => {
    const { orderId } = await order({ items: [line('hat')] });
    expect((await pay(orderId)).status).toBe(409);
    expect(stripeState.sessions).toEqual([]);
  });

  it('will not charge twice for a paid order', async () => {
    const { orderId } = await order();
    await pay(orderId);
    await deliver('checkout.session.completed', { id: 'cs_1', payment_intent: 'pi_1', payment_status: 'paid', metadata: { userId: 'ann', orderId } }, 'acct_sam');
    expect((await pay(orderId)).status).toBe(409);
  });
});

describe('after paying', () => {
  const status = (orderId) => firebase.adminDb.read(`users/ann/orders/${orderId}`).lifecycleStatus;
  const start = async (items = [line('mug', 2), line('pen')]) => {
    const { orderId } = await order({ items });
    await pay(orderId);
    return { orderId, session: { id: 'cs_1', payment_intent: 'pi_1', payment_status: 'paid', metadata: { userId: 'ann', orderId } } };
  };

  it('marks the order paid for the buyer and the seller', async () => {
    const { orderId, session } = await start();
    expect(await deliver('checkout.session.completed', session, 'acct_sam')).toBe(200);
    expect(status(orderId)).toBe('paid');
    expect(firebase.adminDb.read(`sellers/sam/orders/${orderId}`)).toMatchObject({ status: 'paid', userId: 'ann' });
  });

  it("does not believe a payment taken in another seller's account", async () => {
    const { orderId, session } = await start();
    await deliver('checkout.session.completed', session, 'acct_mallory');
    expect(status(orderId)).toBe('pending_payment');
  });

  it('frees the stock of every line when a checkout expires', async () => {
    const { orderId, session } = await start();
    expect(await deliver('checkout.session.expired', session, 'acct_sam')).toBe(200);
    expect(status(orderId)).toBe('expired');
    expect(firebase.adminDb.read('products/mug').reserved).toBe(0);
    expect(firebase.adminDb.read('products/pen').reserved).toBe(0);
  });

  it('keeps the order open after a declined card, so the shopper can try another', async () => {
    const { orderId } = await start();
    await deliver('payment_intent.payment_failed', { id: 'pi_1', metadata: { userId: 'ann', orderId } }, 'acct_sam');
    expect(status(orderId)).toBe('pending_payment');
    expect(firebase.adminDb.read('products/mug').reserved).toBe(2);
  });
});

describe('saved carts', () => {
  it.each([['sync', sync], ['heartbeat', heartbeat]])("cannot %s somebody else's cart", async (name, route) => {
    const body = { userId: 'ann', clientId: 'c1', items: [line('mug')] };
    expect((await post(route, `/api/cart/${name}`, 'bob', body)).status).toBe(403);
    expect(firebase.adminDb.read('users/ann/commerce/activeCart')).toBeUndefined();
  });

  it('saves the cart of the person signed in', async () => {
    await post(sync, '/api/cart/sync', 'ann', { userId: 'ann', clientId: 'c1', siteId: 's1', items: [line('mug', 2)] });
    await post(heartbeat, '/api/cart/heartbeat', 'ann', { userId: 'ann', siteId: 's1' });
    expect(firebase.adminDb.read('users/ann/commerce/cart__s1')).toMatchObject({ items: [{ productId: 'mug', qty: 2 }], version: 1 });
  });
});
