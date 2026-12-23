import { pagesInOrder, pageToAdd } from '@/lib/pageList';

const home = { id: '1', name: 'home', slug: 'home', isHome: true, parentKey: null };
const about = { id: '2', name: 'About', slug: 'about', parentKey: 'home', path: '/about' };
const team = { id: '3', name: 'Team', slug: 'team', parentKey: 'about', path: '/about/team' };
const prices = { id: '4', name: 'Prices', slug: 'prices', parentKey: null };
const names = (pages) => pagesInOrder(pages).map(({ page, depth }) => [page.name, depth]);

describe('the list of pages', () => {
  it('starts with home and puts pages under the one they belong to', () => {
    expect(names([team, prices, about, home])).toEqual([['home', 0], ['About', 0], ['Team', 1], ['Prices', 0]]);
  });

  it('never loses a page, even when the one above it is gone or they point at each other', () => {
    const a = { id: 'a', name: 'A', slug: 'a', parentKey: 'b' };
    const b = { id: 'b', name: 'B', slug: 'b', parentKey: 'a' };
    expect(names([home, team])).toEqual([['home', 0], ['Team', 0]]);
    expect(names([home, a, b]).map(([name]) => name).sort()).toEqual(['A', 'B', 'home']);
  });
});

describe('adding a page', () => {
  const pages = [home, about, team];

  it('makes the address from the name', () => {
    expect(pageToAdd({ name: " What's new? " }, pages)).toMatchObject({ name: "What's new?", slug: 'whats-new', path: '/whats-new', parentKey: 'home', isHome: false });
  });

  it('puts it under another page', () => {
    expect(pageToAdd({ name: 'Ann', address: 'Ann Barber', under: 'about' }, pages)).toMatchObject({ slug: 'ann-barber', path: '/about/ann-barber', parentKey: 'about' });
    expect(pageToAdd({ name: 'Ann', under: 'team' }, pages).path).toBe('/about/team/ann');
  });

  it('lets somebody call a page Shop, now that nothing of ours is in the way', () => {
    expect(pageToAdd({ name: 'Shop' }, pages)).toMatchObject({ slug: 'shop', path: '/shop' });
  });
  it('says what is wrong with an address that cannot be used', () => {
    expect(() => pageToAdd({ name: ' ' }, pages)).toThrow(/name/);
    expect(() => pageToAdd({ name: 'About' }, pages)).toThrow(/already/);
    expect(() => pageToAdd({ name: 'Home' }, pages)).toThrow(/already/);
    expect(() => pageToAdd({ name: '理髪店' }, pages)).toThrow(/address/);
  });
});
