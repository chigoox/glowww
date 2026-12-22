jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('stripe', () => jest.requireActual('../support/fakeStripe'));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { stripeState, resetStripe } = require('../support/fakeStripe');
const { call, createFakeAuth } = require('../support/http');
const create = require('@/app/api/CreateProduct/route');
const update = require('@/app/api/UpdateProduct/route');
const paypalOrder = require('@/app/api/paypal/create-order/route');
const paypalCapture = require('@/app/api/paypal/capture-order/route');

let db;
beforeEach(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_test';
  resetStripe({ prices: {
    price_mine: { product: 'prod_1', unit_amount: 2000, currency: 'usd' },
    price_theirs: { product: 'prod_9', unit_amount: 2000, currency: 'usd' }
  } });
  db = createFakeFirestore({
    'products/p1': { name: 'Pomade', userId: 'ann', stripeProductId: 'prod_1', created: 'then' },
    'users/ann/orders/o1': { status: 'pending' }
  });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth({});
});

const save = (as, productData) => update.POST(call('/api/UpdateProduct', { method: 'POST', as, body: { productData } }));
const add = (as, body) => create.POST(call('/api/CreateProduct', { method: 'POST', as, body }));

it('adds a product to the shop of whoever is signed in', async () => {
  const response = await add('ann', { UID: 'ann', productData: { name: 'Comb', metadata: { price: 5 }, userId: 'bob' } });
  expect(response.status).toBe(200);
  expect(db.read(`products/${(await response.json()).id}`)).toMatchObject({ name: 'Comb', userId: 'ann' });
});

it('does not add products to someone else\'s shop', async () => {
  expect((await add('bob', { UID: 'ann', productData: { name: 'Comb' } })).status).toBe(403);
  expect(stripeState.calls).toEqual([]);
});

it('lets only the seller change a product', async () => {
  expect((await save('bob', { id: 'p1', name: 'Hacked' })).status).toBe(403);
  expect(db.read('products/p1').name).toBe('Pomade');
  expect(stripeState.calls).toEqual([]);
  expect((await save('ann', { id: 'p1', name: 'Clay' })).status).toBe(200);
  expect(db.read('products/p1').name).toBe('Clay');
});

it('keeps who sells a product and its Stripe link when it is edited', async () => {
  await save('ann', { id: 'p1', name: 'Clay', userId: 'bob', stripeProductId: 'prod_9', created: 'now' });
  expect(db.read('products/p1')).toMatchObject({ userId: 'ann', stripeProductId: 'prod_1', created: 'then' });
});

it('reuses a price only when it belongs to the product being saved', async () => {
  await save('ann', { id: 'p1', name: 'Clay', hasVariants: true, variants: [
    { id: 'a', price: 20, stripePriceId: 'price_mine' },
    { id: 'b', price: 20, stripePriceId: 'price_theirs' }
  ] });
  const [mine, theirs] = db.read('products/p1').variants;
  expect(mine.stripePriceId).toBe('price_mine');
  expect(theirs.stripePriceId).not.toBe('price_theirs');
});

it('never marks an order as paid through the unfinished PayPal checkout', async () => {
  for (const [route, path] of [[paypalOrder, 'create-order'], [paypalCapture, 'capture-order']]) {
    const response = await route.POST(call(`/api/paypal/${path}`, {
      method: 'POST', as: 'ann', body: { orderId: 'o1', userId: 'ann', sellerUserId: 'ann', items: [{ unit_amount: 1, qty: 1 }] }
    }));
    expect(response.status).toBe(501);
  }
  expect(db.read('users/ann/orders/o1').status).toBe('pending');
});
