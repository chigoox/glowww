// Where a shop delivers and what it charges: the seller's to set, nobody else's.
import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const route = require('@/app/api/seller/delivery/route');

const send = async (method, as, body) => {
  const response = await route[method](call('/api/seller/delivery', { method, as, body }));
  return { status: response.status, ...(await response.json()) };
};

beforeEach(() => {
  firebase.adminAuth = createFakeAuth();
  firebase.adminDb = createFakeFirestore({ 'sellers/sam': { stripeAccountId: 'acct_sam' } });
});

it('starts as free delivery in the United States', async () => {
  expect(await send('GET', 'sam')).toMatchObject({ status: 200, countries: ['US'], price: 0 });
});

it('keeps what the seller chose, and the rest of their record', async () => {
  expect(await send('PUT', 'sam', { countries: ['IE', 'GB'], price: 450 })).toMatchObject({ status: 200, countries: ['GB', 'IE'], price: 450 });
  expect(await send('GET', 'sam')).toMatchObject({ countries: ['GB', 'IE'], price: 450 });
  expect(firebase.adminDb.read('sellers/sam').stripeAccountId).toBe('acct_sam');
  expect(await send('GET', 'ann')).toMatchObject({ countries: ['US'], price: 0 });
});

it.each([
  ['nowhere', { countries: [], price: 0 }],
  ['a country that does not exist', { countries: ['US', 'XX'], price: 0 }],
  ['a price below nothing', { countries: ['US'], price: -1 }],
  ['part of a cent', { countries: ['US'], price: 4.5 }],
  ['no price', { countries: ['US'] }]
])('refuses %s', async (_, body) => {
  expect((await send('PUT', 'sam', body)).status).toBe(400);
  expect(firebase.adminDb.read('sellers/sam').delivery).toBeUndefined();
});

it('needs someone signed in', async () => {
  expect((await send('GET')).status).toBe(401);
  expect((await send('PUT', undefined, { countries: ['US'], price: 0 })).status).toBe(401);
});
