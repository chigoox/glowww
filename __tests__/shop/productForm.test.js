import { namesOf, plainText, startingProduct, variantsOf } from '@/lib/productForm';

describe('reading a list a shop owner typed', () => {
  test('takes older products, whose tags were saved as one piece of text', () => {
    expect(namesOf('summer, limited,,summer ')).toEqual(['summer', 'limited']);
  });
  test('takes a list, and categories saved with their picture', () => {
    expect(namesOf(['Hair', { name: 'Beard', image: 'x' }, null, { image: 'y' }])).toEqual(['Hair', 'Beard']);
  });
  test('is empty when nothing was saved', () => {
    expect(namesOf(undefined)).toEqual([]);
  });
});

describe('making variants from options', () => {
  const options = [{ name: 'Size', values: ['S', 'M'] }, { name: 'Color', values: ['Red'] }];

  test('makes one for every combination, at the product price', () => {
    expect(variantsOf({ options, variants: [], price: 20 }).map(({ title, price, active }) => ({ title, price, active }))).toEqual([
      { title: 'Size: S / Color: Red', price: 20, active: true },
      { title: 'Size: M / Color: Red', price: 20, active: true }
    ]);
  });
  test('keeps what was already set on a combination that still exists', () => {
    const [small] = variantsOf({ options, variants: [], price: 20 });
    const again = variantsOf({ options: [{ name: 'Size', values: ['S', 'L'] }, options[1]], variants: [{ ...small, price: 35, quantity: 4, stripePriceId: 'price_1' }], price: 20 });
    expect(again[0]).toEqual({ ...small, price: 35, quantity: 4, stripePriceId: 'price_1' });
    expect(again[1]).toMatchObject({ title: 'Size: L / Color: Red', price: 20 });
  });
  test('ignores the spaces around what was typed', () => {
    const typed = [{ name: ' Size', values: ['S', ' M', 'M '] }];
    expect(variantsOf({ options: typed, variants: [], price: 20 }).map(({ title }) => title)).toEqual(['Size: S', 'Size: M']);
  });
  test('gives each its own id', () => {
    const ids = variantsOf({ options, variants: [], price: 20 }).map(({ id }) => id);
    expect(new Set(ids).size).toBe(2);
  });
  test('ignores an option with no name or no values', () => {
    expect(variantsOf({ options: [{ name: '', values: ['S'] }, { name: 'Size', values: [] }], variants: [], price: 20 })).toEqual([]);
  });
});

describe('opening the form', () => {
  test('a new product starts empty rather than already named', () => {
    expect(startingProduct()).toMatchObject({ name: '', active: true, metadata: { price: null, tags: [], collections: [] } });
  });
  test('an older product opens with its tags as a list and everything else kept', () => {
    const product = { id: 'p1', name: 'Oil', stripeProductId: 'prod_1', metadata: { price: 18, tags: 'beard,oil', isNew: 'yes' } };
    expect(startingProduct(product)).toMatchObject({ id: 'p1', name: 'Oil', stripeProductId: 'prod_1', metadata: { price: 18, tags: ['beard', 'oil'], isNew: 'yes' } });
  });
});

describe('a description as plain words', () => {
  test('keeps the words and the breaks between paragraphs', () => {
    expect(plainText('<h2>Beard oil</h2><p>Soft &amp; light.<br>30&nbsp;ml</p>')).toBe('Beard oil\nSoft & light.\n30 ml');
  });
  test('does not turn written-out code back into code', () => {
    expect(plainText('<p>&amp;lt;b&amp;gt;</p>')).toBe('&lt;b&gt;');
  });
  test('is empty for an empty box', () => {
    expect(plainText('<p>&nbsp;</p>')).toBe('');
    expect(plainText(undefined)).toBe('');
  });
});
