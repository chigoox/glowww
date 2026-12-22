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

describe('what a product costs the seller', () => {
  const cost = (id) => db.read(`products/${id}/private/cost`);

  it('is kept off the public record of a new product', async () => {
    const { id } = await (await add('ann', { productData: { name: 'Comb', metadata: { price: 5, costPerItem: 2 } } })).json();
    expect(db.read(`products/${id}`).metadata).toEqual({ price: 5 });
    expect(cost(id)).toEqual({ costPerItem: 2 });
  });

  it('is kept off the public record when it is changed or cleared', async () => {
    await save('ann', { id: 'p1', name: 'Clay', metadata: { price: 5, costPerItem: 3 } });
    expect(db.read('products/p1').metadata).toEqual({ price: 5 });
    expect(cost('p1')).toEqual({ costPerItem: 3 });
    await save('ann', { id: 'p1', name: 'Clay', metadata: { price: 5, costPerItem: null } });
    expect(cost('p1')).toEqual({ costPerItem: null });
  });

  it('moves off the public record of an older product, and is not lost', async () => {
    await db.doc('products/p1').set({ metadata: { price: 5, costPerItem: 4 } }, { merge: true });
    await save('ann', { id: 'p1', name: 'Clay' });
    expect(db.read('products/p1').metadata).toEqual({ price: 5 });
    expect(cost('p1')).toEqual({ costPerItem: 4 });
    await save('ann', { id: 'p1', name: 'Wax' });
    expect(cost('p1')).toEqual({ costPerItem: 4 });
  });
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

it('tells Stripe about a product in plain words', async () => {
  const productData = { name: 'Comb', description: '<p>Fine <b>teeth</b></p>', metadata: { price: 5, tags: ['hair', 'tools'] } };
  await add('ann', { productData });
  await save('ann', { id: 'p1', ...productData });
  const sent = stripeState.calls.filter(({ name, args }) => name.startsWith('products.') && args.name);
  expect(sent).toHaveLength(2);
  for (const { args } of sent) {
    expect(args.description).toBe('Fine teeth');
    expect(args.metadata.tags).toBe('hair, tools');
  }
  expect(db.read('products/p1')).toMatchObject({ description: productData.description, metadata: { tags: ['hair', 'tools'] } });
});

// Stripe refuses a new product whose description is an empty text.
it('leaves the description out when there is none', async () => {
  await add('ann', { productData: { name: 'Comb', description: '<p></p>', metadata: { price: 5 } } });
  expect(stripeState.calls.find(({ name }) => name === 'products.create').args.description).toBeUndefined();
});

it('keeps the stock held for unpaid orders when a product is edited', async () => {
  const variants = [{ id: 'a', title: 'S', price: 20, quantity: 5, reserved: 2, stripePriceId: 'price_mine' }];
  await db.doc('products/p1').update({ reserved: 3, variants });
  await save('ann', { id: 'p1', name: 'Clay', reserved: 0, hasVariants: true, variants: [{ ...variants[0], quantity: 9, reserved: 0 }, { id: 'b', title: 'M', price: 20, reserved: 7 }] });
  expect(db.read('products/p1').reserved).toBe(3);
  expect(db.read('products/p1').variants.map(({ quantity, reserved }) => ({ quantity, reserved }))).toEqual([{ quantity: 9, reserved: 2 }, { quantity: undefined, reserved: undefined }]);
});

describe('when Stripe will not take the product', () => {
  const answer = async (failure) => {
    stripeState.failure = failure;
    return Promise.all([add('ann', { productData: { name: 'Comb', metadata: { price: 5 } } }), save('ann', { id: 'p1', name: 'Clay' })])
      .then((responses) => Promise.all(responses.map(async (response) => ({ status: response.status, ...(await response.json()) }))));
  };

  it('says so in plain words when Stripe cannot be reached', async () => {
    const down = Object.assign(new Error('An error occurred with our connection to Stripe. Request was retried 1 times.'), { type: 'StripeConnectionError' });
    for (const result of await answer(down)) {
      expect(result).toMatchObject({ status: 502, code: 'STRIPE_UNAVAILABLE', error: 'Stripe did not answer, so the product was not saved. Try again in a minute.' });
    }
    expect(db.read('products/p1').name).toBe('Pomade');
  });

  it("passes on what Stripe says is wrong with the owner's product", async () => {
    const small = Object.assign(new Error('Amount must be at least $0.50 usd'), { type: 'StripeInvalidRequestError' });
    for (const result of await answer(small)) expect(result).toMatchObject({ status: 400, error: 'Amount must be at least $0.50 usd' });
  });
});

it('says which variant has no price instead of throwing it away', async () => {
  const productData = { name: 'Shirt', hasVariants: true, variants: [{ id: 'a', title: 'Size: S', price: 20 }, { id: 'b', title: 'Size: M', price: 0 }] };
  for (const response of [await add('ann', { productData }), await save('ann', { id: 'p1', ...productData })]) {
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain('Size: M');
  }
  expect(stripeState.calls).toEqual([]);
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
