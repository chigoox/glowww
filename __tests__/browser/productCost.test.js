// Opening a saved product for editing, with what it costs the seller.
jest.mock('@/Firebase', () => ({ AUTH: { currentUser: null } }));
jest.mock('@/lib/firebase', () => ({ db: {}, auth: { currentUser: null, authStateReady: async () => {} } }));
jest.mock('firebase/firestore', () => require('../support/browserFirestore'));

const { createFakeFirestore } = require('../support/fakeFirestore');
const { productToEdit } = require('@/app/dashboard/Admin/AdminUtil');

const browser = require('../support/browserFirestore');
const mug = { id: 'mug', name: 'Mug', metadata: { price: 12 } };

it('fills in the cost from where only the seller can read it', async () => {
  browser.use(createFakeFirestore({ 'products/mug/private/cost': { costPerItem: 4 } }));
  expect(await productToEdit(mug)).toEqual({ id: 'mug', name: 'Mug', metadata: { price: 12, costPerItem: 4 } });
});

it('keeps the cost of a product saved before costs were private', async () => {
  browser.use(createFakeFirestore({}));
  expect((await productToEdit({ ...mug, metadata: { price: 12, costPerItem: 5 } })).metadata.costPerItem).toBe(5);
  expect(await productToEdit(mug)).toEqual(mug);
});

it('does not open a product whose cost could not be read, because saving it would erase the cost', async () => {
  browser.use({ doc: () => ({ get: async () => { throw new Error('offline'); } }) });
  await expect(productToEdit(mug)).rejects.toThrow('offline');
});
