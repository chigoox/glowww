// The one-time clean-up of products saved while their cost was still public.
import { hideSavedCosts } from '@/lib/productCost';

const { createFakeFirestore } = require('../support/fakeFirestore');

const shop = () => createFakeFirestore({
  'products/mug': { name: 'Mug', metadata: { price: 12, costPerItem: 4 } },
  'products/free': { name: 'Sticker', metadata: { price: 1, costPerItem: 0 } },
  'products/tee': { name: 'Tee', metadata: { price: 20 } },
  'products/tee/private/cost': { costPerItem: 7.5 },
  'products/bare': { name: 'Bare' }
});

it('moves each public cost to where only the seller can read it', async () => {
  const db = shop();
  expect(await hideSavedCosts(db)).toBe(2);
  expect(db.read('products/mug')).toEqual({ name: 'Mug', metadata: { price: 12 } });
  expect(db.read('products/mug/private/cost')).toEqual({ costPerItem: 4 });
  expect(db.read('products/free/private/cost')).toEqual({ costPerItem: 0 });
  expect(db.read('products/tee/private/cost')).toEqual({ costPerItem: 7.5 });
  expect(await hideSavedCosts(db)).toBe(0);
});

it('only counts when asked to', async () => {
  const db = shop();
  expect(await hideSavedCosts(db, { onlyCount: true })).toBe(2);
  expect(db.read('products/mug').metadata.costPerItem).toBe(4);
});
