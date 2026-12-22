// What the shopper's browser does between "Check out" and coming back.
jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null, authStateReady: async () => {} } }));

const { dropUnpaidOrder, openPayment, readReturn, finishOrder } = require('@/lib/checkout');

const CART = { siteId: 's1', sellerUserId: 'sam', userId: null, items: [{ productId: 'mug', qty: 1, price: 1250 }], codes: ['TEN'], note: 'Ring twice' };
let asked;
let answers;

beforeEach(() => {
  asked = [];
  answers = {
    '/api/cart/create-order': { ok: true, orderId: 'order-abc123', guestId: 'guest_1', total: 1250 },
    '/api/stripe/cart-checkout': { url: 'https://pay.test/1' },
    '/api/cart/cancel-order': { ok: true }
  };
  global.fetch = jest.fn(async (url, { body }) => {
    asked.push([url, JSON.parse(body)]);
    const answer = answers[url];
    return new Response(JSON.stringify(answer), { status: answer.error ? 409 : 200 });
  });
  const kept = new Map();
  global.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
});
afterEach(() => { delete global.localStorage; });

it('opens the payment page of a visitor with the ID their order came with', async () => {
  expect((await openPayment(CART)).url).toBe('https://pay.test/1');
  expect(asked).toEqual([
    ['/api/cart/create-order', { sellerUserId: 'sam', siteId: 's1', items: CART.items, discounts: [{ code: 'TEN' }], note: 'Ring twice' }],
    ['/api/stripe/cart-checkout', { meta: { orderId: 'order-abc123', guestId: 'guest_1' } }]
  ]);
});

it('lets go of what an unpaid order was holding, once', async () => {
  await openPayment(CART);
  asked.length = 0;
  await dropUnpaidOrder('another-site');
  expect(asked).toEqual([]);
  await dropUnpaidOrder('s1');
  await dropUnpaidOrder('s1');
  expect(asked).toEqual([['/api/cart/cancel-order', { userId: 'guest_1', orderId: 'order-abc123' }]]);
});

it('drops the order of someone signed in as themselves', async () => {
  answers['/api/cart/create-order'] = { ok: true, orderId: 'o2', total: 1250 };
  await openPayment({ ...CART, userId: 'ann' });
  expect(asked[0][1].userId).toBe('ann');
  expect(asked[1][1]).toEqual({ meta: { orderId: 'o2' } });
  await dropUnpaidOrder('s1');
  expect(asked.at(-1)[1]).toEqual({ userId: 'ann', orderId: 'o2' });
});

it('carries on when the earlier order cannot be dropped', async () => {
  await openPayment(CART);
  answers['/api/cart/cancel-order'] = { ok: false, error: 'This order can no longer be cancelled' };
  await expect(dropUnpaidOrder('s1')).resolves.toBeUndefined();
});

it("says why in the shop's words when the payment page cannot be opened", async () => {
  answers['/api/stripe/cart-checkout'] = { error: 'This shop cannot take card payments yet' };
  await expect(openPayment(CART)).rejects.toThrow('This shop cannot take card payments yet');
});

it('gives the number of the order that was just paid for, once', async () => {
  await openPayment(CART);
  expect(finishOrder('s1')).toBe('ABC123');
  expect(finishOrder('s1')).toBeNull();
});

it('works in a browser that keeps nothing', async () => {
  const refuse = () => { throw new Error('storage is off'); };
  global.localStorage = { getItem: refuse, setItem: refuse, removeItem: refuse };
  expect((await openPayment(CART)).url).toBe('https://pay.test/1');
  await dropUnpaidOrder('s1');
  expect(finishOrder('s1')).toBeNull();
});

it('reads how the shopper came back, and leaves a clean address', () => {
  expect(readReturn('https://ann.test/shop?page=2&checkout=success#top')).toEqual({ outcome: 'success', address: 'https://ann.test/shop?page=2#top' });
  expect(readReturn('https://ann.test/shop?checkout=cancelled')).toEqual({ outcome: 'cancelled', address: 'https://ann.test/shop' });
  expect(readReturn('https://ann.test/shop?checkout=else')).toBeNull();
  expect(readReturn('https://ann.test/shop')).toBeNull();
});
