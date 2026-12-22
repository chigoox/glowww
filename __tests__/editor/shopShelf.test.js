import { onShelf, shelf } from '@/lib/shopShelf';

const own = [{ id: 'p1', name: 'Beard oil', price: 1800 }];

it('shows a shop its own products', () => {
  expect(shelf(own, { editing: true })).toEqual(own);
  expect(shelf(own, { editing: false })).toEqual(own);
});

it('never shows a visitor products the shop does not sell', () => {
  expect(shelf([], { editing: false })).toEqual([]);
});

it('fills an empty shop with marked samples while it is being designed', () => {
  const samples = shelf([], { editing: true });
  expect(samples.length).toBeGreaterThan(0);
  expect(samples.every((product) => product.sample && product.images.length && product.price > 0)).toBe(true);
});

it('leaves the samples out when asked', () => {
  expect(shelf([], { editing: true, hideSamples: true })).toEqual([]);
});

describe('a saved product, as a shopper sees it', () => {
  const saved = { id: 'p1', name: 'Tee', active: true, images: ['a.jpg'], metadata: { price: 10, compareAtPrice: 15, category: 'Tops', collections: ['Summer'] } };
  const variant = (id, over) => ({ id, title: `Size: ${id}`, price: 20, active: true, quantity: 1, ...over });

  it('has its prices in cents', () => {
    expect(onShelf(saved)).toMatchObject({ id: 'p1', name: 'Tee', price: 1000, originalPrice: 1500, category: 'Tops', collections: ['Summer'], variants: [], soldOut: false });
  });

  it('has an old price only when it was higher', () => {
    expect(onShelf({ ...saved, metadata: { price: 10, compareAtPrice: 0 } }).originalPrice).toBeUndefined();
    expect(onShelf({ ...saved, metadata: { price: 10, compareAtPrice: null } }).originalPrice).toBeUndefined();
  });

  it('is not there while it is off sale', () => {
    expect(onShelf({ ...saved, active: false })).toBeNull();
  });

  it('offers the variants on sale, named and priced, from the lowest price', () => {
    const shown = onShelf({ ...saved, hasVariants: true, variants: [variant('S'), variant('M', { price: 12.5 }), variant('L', { active: false, price: 1 })] });
    expect(shown.price).toBe(1250);
    expect(shown.variants).toEqual([
      { id: 'S', name: 'Size: S', price: 2000, soldOut: false },
      { id: 'M', name: 'Size: M', price: 1250, soldOut: false }
    ]);
  });

  it('forgets variants once the owner switches them off', () => {
    expect(onShelf({ ...saved, hasVariants: false, variants: [variant('S')] })).toMatchObject({ price: 1000, variants: [] });
  });

  it('is sold out when nothing counted is left', () => {
    expect(onShelf({ ...saved, trackQuantity: true, quantity: 2, reserved: 2 }).soldOut).toBe(true);
    const some = onShelf({ ...saved, trackQuantity: true, quantity: 0, hasVariants: true, variants: [variant('S', { quantity: 0 }), variant('M')] });
    expect(some.soldOut).toBe(false);
    expect(some.variants.map(({ soldOut }) => soldOut)).toEqual([true, false]);
    expect(onShelf({ ...saved, trackQuantity: true, hasVariants: true, variants: [variant('S', { quantity: 0 })] }).soldOut).toBe(true);
  });
});
