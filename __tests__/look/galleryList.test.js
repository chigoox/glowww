import { categoriesIn, inGallery, sentence, startAt, usedText } from '@/lib/galleryList';
import { afterSignIn } from '@/lib/returnPath';

const card = (id, more) => ({ id, name: id, description: '', category: 'business', tags: [], maker: 'Ann', uses: 0, rating: 0, ratings: 0, createdAt: '2026-06-01T00:00:00.000Z', ...more });
const ids = (list) => list.map(({ id }) => id);

describe('what the gallery lists', () => {
  const list = [
    card('fade', { tags: ['Dark'], uses: 2, createdAt: '2026-06-03T00:00:00.000Z' }),
    card('yoga', { category: 'events', description: 'Calm classes', uses: 9, rating: 4 }),
    card('mine', { mine: true, rating: 5, createdAt: '2026-06-02T00:00:00.000Z' })
  ];

  it('keeps the best-first order it was given', () => {
    expect(ids(inGallery(list))).toEqual(['fade', 'yoga', 'mine']);
  });

  it('finds words in the name, description, maker and tags', () => {
    expect(ids(inGallery(list, { words: 'dark' }))).toEqual(['fade']);
    expect(ids(inGallery(list, { words: ' CALM ' }))).toEqual(['yoga']);
  });

  it('narrows to a category, and to your own', () => {
    expect(ids(inGallery(list, { category: 'events' }))).toEqual(['yoga']);
    expect(ids(inGallery(list, { only: 'mine' }))).toEqual(['mine']);
  });

  it('sorts without changing the list it was given', () => {
    expect(ids(inGallery(list, { sort: 'newest' }))).toEqual(['fade', 'mine', 'yoga']);
    expect(ids(inGallery(list, { sort: 'used' }))).toEqual(['yoga', 'fade', 'mine']);
    expect(ids(inGallery(list, { sort: 'rated' }))).toEqual(['mine', 'yoga', 'fade']);
    expect(ids(list)).toEqual(['fade', 'yoga', 'mine']);
  });

  it('offers only the categories that have something in them, by name', () => {
    expect(categoriesIn([...list, card('odd', { category: 'Barbers' })])).toEqual([
      { value: 'business', label: 'Business' }, { value: 'events', label: 'Events' }, { value: 'Barbers', label: 'Barbers' }
    ]);
    expect(categoriesIn([card('shop', { category: 'ecommerce' })])).toEqual([{ value: 'ecommerce', label: 'Online shop' }]);
  });
});

it('ends a reason with a full stop, unless it already ends itself', () => {
  expect(['It uses another shop\'s logo', ' Copied. ', 'Why this?'].map(sentence)).toEqual(['It uses another shop\'s logo.', 'Copied.', 'Why this?']);
});

it('says how much a template has been used', () => {
  expect([0, 1, 1200].map(usedText)).toEqual(['Not yet', 'Once', '1.2K times']);
});

describe('starting from a template on the public page', () => {
  it('goes straight to naming the site when signed in', () => {
    expect(startAt('t1', true)).toBe('/dashboard?tab=templates&use=t1');
  });

  it('comes back to the same template after signing in', () => {
    const address = new URL(startAt('t&1', false), 'https://studio.test');
    expect(address.pathname).toBe('/Login');
    expect(afterSignIn({ search: address.search, origin: address.origin })).toBe('/dashboard?tab=templates&use=t%261');
  });
});
