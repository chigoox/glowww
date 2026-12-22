import { alsoLike } from '@/lib/suggestions';

const product = (id, more = {}) => ({ id, name: id, metadata: { price: 5, category: 'Hair' }, ...more });
const inCart = (productId, category = 'Hair') => ({ productId, meta: { category } });
const ids = (list) => list.map(({ id }) => id);

it('offers what is not in the cart yet, at the price the shop shows', () => {
  const list = alsoLike([product('clay'), product('comb', { images: ['comb.jpg'] })], [inCart('clay')]);
  expect(list).toEqual([expect.objectContaining({ id: 'comb', name: 'comb', price: 500, images: ['comb.jpg'], category: 'Hair' })]);
});

it('leaves out what cannot be added with one press', () => {
  const list = alsoLike([
    product('off-sale', { active: false }),
    product('sold-out', { trackQuantity: true, quantity: 0 }),
    product('pick-a-size', { variants: [{ id: 's', title: 'S', price: 5 }, { id: 'm', title: 'M', price: 5 }] }),
    product('comb')
  ], [inCart('clay')]);
  expect(ids(list)).toEqual(['comb']);
});

it('takes turns between the categories in the cart, newest first, up to six', () => {
  const hair = [1, 2, 3, 4, 5].map((n) => product(`hair${n}`));
  const skin = [1, 2, 3, 4, 5].map((n) => product(`skin${n}`, { metadata: { price: 5, category: 'Skin' } }));
  const list = alsoLike([...hair, ...skin], [inCart('clay'), inCart('balm', 'Skin')]);
  expect(ids(list)).toEqual(['skin1', 'hair1', 'skin2', 'hair2', 'skin3', 'hair3']);
});
