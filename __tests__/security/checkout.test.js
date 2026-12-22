import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';
import { resetStripe, stripeState } from '../support/fakeStripe';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('stripe', () => jest.requireActual('../support/fakeStripe'));

const firebase = require('@/lib/firebaseAdmin');
const validateCart = require('@/app/api/cart/validate/route');
const createOrder = require('@/app/api/cart/create-order/route');
const checkout = require('@/app/api/stripe/cart-checkout/route');
const webhook = require('@/app/api/stripe/webhook/route');
const sync = require('@/app/api/cart/sync/route');
const heartbeat = require('@/app/api/cart/heartbeat/route');
const cancel = require('@/app/api/cart/cancel-order/route');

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

  it('keeps the note the shopper wrote, for both sides', async () => {
    const { orderId } = await order({ note: '  Leave it by the back door  ' });
    expect(firebase.adminDb.read(`users/ann/orders/${orderId}`).note).toBe('Leave it by the back door');
    expect(firebase.adminDb.read(`sellers/sam/orders/${orderId}`).note).toBe('Leave it by the back door');
    expect((await order({ note: 'x'.repeat(501) })).status).toBe(400);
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

it('says on the payment page which size or color is being bought', async () => {
  await firebase.adminDb.doc('products/tee').set({ userId: 'sam', name: 'Tee', hasVariants: true, variants: [
    { id: 'm', title: 'M / Red', price: 20, options: [{ name: 'Size', value: 'M' }, { name: 'Color', value: 'Red' }] }
  ] });
  await pay((await order({ items: [line('tee', 1, { variantId: 'm' })] })).orderId);
  expect(stripeState.sessions.at(-1).params.line_items[0].price_data.product_data.name).toBe('Tee, M, Red');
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

describe('the currency', () => {
  it("is the shop's, whatever the browser says", async () => {
    const { orderId } = await order({ currency: 'IDR' });
    expect(firebase.adminDb.read(`users/ann/orders/${orderId}`).currency).toBe('USD');
    await firebase.adminDb.doc('products/mug').set({ currency: 'eur' }, { merge: true });
    const abroad = await order({ currency: 'USD' });
    expect(firebase.adminDb.read(`users/ann/orders/${abroad.orderId}`).currency).toBe('EUR');
    await pay(abroad.orderId);
    expect(stripeState.sessions[0].params.line_items[0].price_data.currency).toBe('eur');
  });

  it('has to be the same for everything in one order', async () => {
    await firebase.adminDb.doc('products/mug').set({ currency: 'eur' }, { merge: true });
    expect((await order({ items: [line('mug'), line('pen')] })).status).toBe(409);
    expect(firebase.adminDb.read('products/mug').reserved).toBeUndefined();
  });

  it('is told to the cart', async () => {
    await firebase.adminDb.doc('products/mug').set({ currency: 'eur' }, { merge: true });
    expect(await post(validateCart, '/api/cart/validate', undefined, { items: [line('mug')] })).toMatchObject({ currency: 'EUR' });
  });
});

describe('buying without an account', () => {
  const visit = (body, headers) => post(createOrder, '/api/cart/create-order', undefined, { sellerUserId: 'sam', items: [line('mug')], ...body }, headers);
  const visitorPays = (orderId, guestId) => post(checkout, '/api/stripe/cart-checkout', undefined, { meta: { orderId, guestId } });

  it('lets a visitor order and pay', async () => {
    const { status, orderId, guestId } = await visit();
    expect(status).toBe(200);
    expect(await visitorPays(orderId, guestId)).toMatchObject({ status: 200, url: 'https://checkout.stripe.test/session' });
    const { id, params } = stripeState.sessions[0];
    await deliver('checkout.session.completed', { id, payment_intent: 'pi_1', payment_status: 'paid', metadata: params.metadata }, 'acct_sam');
    expect(firebase.adminDb.read(`users/${guestId}/orders/${orderId}`).lifecycleStatus).toBe('paid');
    expect(firebase.adminDb.read(`sellers/sam/orders/${orderId}`)).toMatchObject({ status: 'paid', userId: guestId });
  });

  it('never lets a visitor speak for a member', async () => {
    expect((await visit({ userId: 'ann' })).status).toBe(401);
    const { orderId } = await order();
    expect((await visitorPays(orderId, 'ann')).status).toBe(401);
    expect((await visitorPays(orderId)).status).toBe(401);
  });

  it("keeps one visitor out of another's order", async () => {
    const mine = await visit();
    const other = await visit();
    expect(mine.guestId).not.toBe(other.guestId);
    expect((await visitorPays(mine.orderId, other.guestId)).status).toBe(404);
  });

  it('does not give a member a visitor id', async () => {
    expect((await order()).guestId).toBeUndefined();
  });

  it('stops one address holding stock with endless orders', async () => {
    const from = { 'x-forwarded-for': '203.0.113.9' };
    await firebase.adminDb.doc('products/pen').set({ stock: 1000 }, { merge: true });
    const answers = [];
    for (let i = 0; i < 25; i++) answers.push((await visit({ items: [line('pen')] }, from)).status);
    expect(answers[0]).toBe(200);
    expect(answers.at(-1)).toBe(429);
    expect((await visit({ items: [line('pen')] }, { 'x-forwarded-for': '203.0.113.10' })).status).toBe(200);
  });
});

describe('delivery', () => {
  const ships = (id) => firebase.adminDb.doc(`products/${id}`).set({ requiresShipping: true }, { merge: true });
  const paidSession = (over) => {
    const { id, params } = stripeState.sessions.at(-1);
    return { id, payment_intent: 'pi_1', payment_status: 'paid', metadata: params.metadata, ...over };
  };

  it('asks for an address and a phone number only when something has to be sent', async () => {
    await pay((await order({ items: [line('pen')] })).orderId);
    expect(stripeState.sessions[0].params.shipping_address_collection).toBeUndefined();
    expect(stripeState.sessions[0].params.shipping_options).toBeUndefined();
    await ships('mug');
    await pay((await order({ items: [line('pen'), line('mug')] })).orderId);
    expect(stripeState.sessions[1].params).toMatchObject({
      shipping_address_collection: { allowed_countries: ['US'] }, phone_number_collection: { enabled: true }
    });
  });

  it("adds the seller's delivery price once, after the discount, and charges it", async () => {
    await ships('mug');
    await firebase.adminDb.doc('sellers/sam').set({ delivery: { countries: ['GB', 'IE'], price: 450 } });
    const cart = await post(validateCart, '/api/cart/validate', undefined, { items: [line('mug', 2)], discounts: [{ code: 'TEN' }] });
    expect(cart).toMatchObject({ subtotal: 2500, discountAmount: 250, delivery: 450, needsDelivery: true, total: 2700 });
    const made = await order({ items: [line('mug', 2)], discounts: [{ code: 'TEN' }] });
    expect(made).toMatchObject({ delivery: 450, total: 2700 });
    await pay(made.orderId);
    const { params } = stripeState.sessions[0];
    expect(params.shipping_address_collection.allowed_countries).toEqual(['GB', 'IE']);
    expect(params.shipping_options[0].shipping_rate_data).toMatchObject({ type: 'fixed_amount', fixed_amount: { amount: 450, currency: 'usd' } });
    expect(stripeState.calls.find((c) => c.name === 'coupons.create').args.amount_off).toBe(250);
  });

  it('does not charge for delivery when nothing has to be sent', async () => {
    await firebase.adminDb.doc('sellers/sam').set({ delivery: { countries: ['GB'], price: 450 } });
    expect(await order()).toMatchObject({ delivery: 0, total: 1250 });
  });

  it('tells the seller who bought it, what, and where to send it', async () => {
    await ships('mug');
    const { orderId } = await order({ items: [line('mug', 2)] });
    await pay(orderId);
    const address = { line1: '1 High St', line2: null, city: 'Leeds', state: null, postal_code: 'LS1 1AA', country: 'GB' };
    await deliver('checkout.session.completed', paidSession({
      customer_details: { name: 'Bea Shopper', email: 'bea@example.test', phone: '+15555550123', address },
      shipping_details: { name: 'Bea at work', address }
    }), 'acct_sam');
    const seen = {
      status: 'paid', needsDelivery: true,
      items: [{ productId: 'mug', name: 'Mug', qty: 2, price: 1250 }],
      customer: { name: 'Bea Shopper', email: 'bea@example.test', phone: '+15555550123' },
      shipping: { name: 'Bea at work', address }
    };
    expect(firebase.adminDb.read(`sellers/sam/orders/${orderId}`)).toMatchObject(seen);
    expect(firebase.adminDb.read(`users/ann/orders/${orderId}`)).toMatchObject(seen);
  });
});

describe('stock held for an order', () => {
  const held = () => firebase.adminDb.read('products/mug').reserved || 0;
  const status = (orderId) => firebase.adminDb.read(`users/ann/orders/${orderId}`).lifecycleStatus;

  it('is freed when the payment page cannot be opened', async () => {
    const { orderId } = await order();
    stripeState.failure = new Error('Stripe is down');
    expect((await pay(orderId)).status).toBe(500);
    expect(status(orderId)).toBe('canceled');
    expect(held()).toBe(0);
  });

  it('is freed when the shop turns out not to take cards', async () => {
    await firebase.adminDb.doc('stripe_connect/sam').delete();
    const { orderId } = await order();
    expect((await pay(orderId)).status).toBe(409);
    expect(held()).toBe(0);
  });

  it('is held no longer than the payment page is open', async () => {
    const before = Date.now();
    const { orderId } = await order();
    await pay(orderId);
    const minutes = (stripeState.sessions[0].params.expires_at * 1000 - before) / 60000;
    expect(minutes).toBeGreaterThan(30); // Stripe refuses anything shorter
    expect(minutes).toBeLessThan(35);
  });

  it('stays held while a bank payment is on its way', async () => {
    const { orderId } = await order();
    await pay(orderId);
    const session = { id: stripeState.sessions[0].id, payment_intent: 'pi_1', payment_status: 'unpaid', metadata: { userId: 'ann', orderId } };
    await deliver('checkout.session.completed', session, 'acct_sam');
    expect(status(orderId)).toBe('processing');
    expect(held()).toBe(1);
    await deliver('checkout.session.async_payment_failed', session, 'acct_sam');
    expect(status(orderId)).toBe('expired');
    expect(held()).toBe(0);
  });

  it('is sold when the bank payment arrives', async () => {
    const { orderId } = await order();
    await pay(orderId);
    const session = { id: stripeState.sessions[0].id, payment_intent: 'pi_1', payment_status: 'unpaid', metadata: { userId: 'ann', orderId } };
    await deliver('checkout.session.completed', session, 'acct_sam');
    await deliver('checkout.session.async_payment_succeeded', { ...session, payment_status: 'paid' }, 'acct_sam');
    expect(status(orderId)).toBe('paid');
  });
});

describe('one payment page per order', () => {
  const dropAs = (as, orderId, userId) => post(cancel, '/api/cart/cancel-order', as, { userId, orderId });
  const drop = (orderId) => dropAs('ann', orderId, 'ann');

  it('closes the first page when a second is opened', async () => {
    const { orderId } = await order();
    await pay(orderId);
    expect((await pay(orderId)).status).toBe(200);
    expect(stripeState.sessions.map((s) => s.status)).toEqual(['expired', 'open']);
  });

  it('cancelling an order closes its page, so it cannot be paid later', async () => {
    const { orderId } = await order();
    await pay(orderId);
    expect((await drop(orderId)).status).toBe(200);
    expect(stripeState.sessions[0].status).toBe('expired');
    expect(firebase.adminDb.read('products/mug').reserved).toBe(0);
  });

  it('will not cancel an order that has just been paid', async () => {
    const { orderId } = await order();
    await pay(orderId);
    stripeState.sessions[0].status = 'complete'; // paid, and the webhook is on its way
    expect((await drop(orderId)).status).toBe(409);
    expect(firebase.adminDb.read(`users/ann/orders/${orderId}`).lifecycleStatus).toBe('pending_payment');
    expect((await pay(orderId)).status).toBe(409);
  });

  it('lets a visitor drop their own order', async () => {
    const { orderId, guestId } = await post(createOrder, '/api/cart/create-order', undefined, { sellerUserId: 'sam', items: [line('mug')] });
    expect((await dropAs(undefined, orderId, 'ann')).status).toBe(401);
    expect((await dropAs(undefined, orderId, guestId)).status).toBe(200);
    expect(firebase.adminDb.read('products/mug').reserved).toBe(0);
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
