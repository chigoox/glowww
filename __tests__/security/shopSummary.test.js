// The numbers on a shop's home screen come from its own orders and products.
import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const { GET } = require('@/app/api/seller/summary/route');

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 5, 30);
const order = (over) => ({ createdAt: NOW - DAY, currency: 'USD', userId: 'ann', status: 'paid', total: 1000, ...over });
const ask = async (as, seller = as) => {
  const response = await GET(call(`/api/seller/summary?sellerUserId=${seller}`, { as }));
  return { status: response.status, ...(await response.json()) };
};

beforeEach(() => {
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  firebase.adminAuth = createFakeAuth();
  firebase.adminDb = createFakeFirestore({});
});
afterEach(() => jest.restoreAllMocks());

it('shows a new shop zeros', async () => {
  expect(await ask('sam')).toEqual({ status: 200, ok: true, days: 30, orders: 0, revenue: {}, customers: 0, products: 0 });
});

it('counts what was paid for, less what was given back', async () => {
  firebase.adminDb = createFakeFirestore({
    'sellers/sam/orders/o1': order({ total: 5000 }),
    'sellers/sam/orders/o2': order({ total: 3000, status: 'fulfilled', refundedAmount: 500 }),
    'sellers/sam/orders/o3': order({ total: 2000, status: 'refunded', refundedAmount: 2000, userId: 'bob' }),
    'sellers/sam/orders/o4': order({ total: 9000, status: 'pending' }),
    'sellers/sam/orders/o5': order({ total: 9000, status: 'expired' })
  });
  expect(await ask('sam')).toMatchObject({ orders: 3, revenue: { USD: 7500 }, customers: 2 });
});

it('counts someone who buys twice without an account as one customer', async () => {
  const visitor = (userId, email) => order({ userId, customer: { name: 'Bea', email, phone: null } });
  firebase.adminDb = createFakeFirestore({
    'sellers/sam/orders/o1': visitor('guest_1', 'bea@example.test'),
    'sellers/sam/orders/o2': visitor('guest_2', 'Bea@example.test'),
    'sellers/sam/orders/o3': visitor('guest_3', 'cal@example.test'),
    'sellers/sam/orders/o4': order({ userId: 'ann' })
  });
  expect(await ask('sam')).toMatchObject({ orders: 4, customers: 3 });
});

it('looks back 30 days', async () => {
  firebase.adminDb = createFakeFirestore({
    'sellers/sam/orders/new': order({ createdAt: NOW - 29 * DAY }),
    'sellers/sam/orders/old': order({ createdAt: NOW - 31 * DAY })
  });
  expect(await ask('sam')).toMatchObject({ orders: 1, revenue: { USD: 1000 } });
});

it('keeps currencies apart', async () => {
  firebase.adminDb = createFakeFirestore({
    'sellers/sam/orders/o1': order({}),
    'sellers/sam/orders/o2': order({ currency: 'EUR', total: 700 })
  });
  expect(await ask('sam')).toMatchObject({ revenue: { USD: 1000, EUR: 700 } });
});

it("counts only the shop's own products", async () => {
  firebase.adminDb = createFakeFirestore({
    'products/p1': { userId: 'sam' }, 'products/p2': { userId: 'sam' }, 'products/p3': { userId: 'bob' }
  });
  expect(await ask('sam')).toMatchObject({ products: 2 });
});

it("does not show anyone else's sales", async () => {
  expect(await ask('bob', 'sam')).toMatchObject({ status: 403 });
});
