// What a site's own menu lists, and where its links lead.
const { menuItems, menuPages, pageKeyAt, siteBase, siteLink, whereItGoes } = require('@/lib/siteMenu');

const saved = [
  { id: 'p1', name: 'home', slug: 'home', isHome: true, path: '/', parentKey: null, content: 'packed', seoTitle: 'x' },
  { id: 'p2', name: 'Prices', slug: 'prices', path: '/prices', parentKey: 'home' },
  { id: 'p3', name: 'Team', slug: 'team', path: '/team', parentKey: 'home' },
  { id: 'p4', name: 'Ann', slug: 'ann', path: '/team/ann', parentKey: 'team' },
  { id: 'p5', name: 'Training', slug: 'training', path: '/team/ann/training', parentKey: 'ann' }
];
const names = (items) => items.map((item) => (item.children.length ? [item.name, item.children.map((child) => `${'-'.repeat(child.depth)}${child.name}`)] : item.name));
const list = (settings, pages = saved) => names(menuItems(menuPages(pages), settings));

describe('what a visitor is told about the pages', () => {
  it('is only what a menu needs', () => {
    expect(menuPages(saved)[1]).toEqual({ key: 'prices', name: 'Prices', path: '/prices', parentKey: null, isHome: false });
    expect(JSON.stringify(menuPages(saved))).not.toMatch(/packed|seo/);
  });
  it('gives the home page a capital letter, as new sites call it "home"', () => {
    expect(menuPages(saved)[0]).toMatchObject({ key: 'home', name: 'Home', path: '/' });
  });
  it('gives a page without a saved address one that opens it', () => {
    expect(menuPages([{ id: 'x1', name: 'About us', slug: 'about-us', path: '/' }])[0].path).toBe('/about-us');
  });
  it('keeps a page whose parent was deleted, at the top', () => {
    expect(menuPages([saved[0], { id: 'p9', name: 'Lost', slug: 'lost', parentKey: 'gone' }])[1].parentKey).toBe(null);
  });
});

describe('what the menu lists', () => {
  it('is the home page and the pages right under it, home first', () => {
    expect(list({})).toEqual(['Home', 'Prices', 'Team']);
    expect(list({}, [...saved].reverse())[0]).toBe('Home');
  });
  it('shows the pages under each one when asked for all pages', () => {
    expect(list({ navMode: 'all-pages' })).toEqual(['Home', 'Prices', ['Team', ['Ann']]]);
  });
  it('goes as deep as the owner chose', () => {
    expect(list({ navMode: 'all-pages', maxMenuDepth: 1 })).toEqual(['Home', 'Prices', 'Team']);
    expect(list({ navMode: 'all-pages', maxMenuDepth: 3 })).toEqual(['Home', 'Prices', ['Team', ['Ann', '-Training']]]);
  });
  it('leaves home out when the owner turned it off', () => {
    expect(list({ showHomePage: false })).toEqual(['Prices', 'Team']);
  });
  it('shows the pages the owner picked, in the order they picked them', () => {
    expect(list({ navMode: 'custom', customSelectedPages: ['ann', 'prices', 'deleted'] })).toEqual(['Home', 'Ann', 'Prices']);
  });
  it('survives two pages that each say they are under the other', () => {
    const loop = [{ id: 'a', name: 'A', slug: 'a', parentKey: 'b' }, { id: 'b', name: 'B', slug: 'b', parentKey: 'a' }];
    expect(list({ navMode: 'all-pages', maxMenuDepth: 3 }, loop).flat(3)).toEqual(expect.arrayContaining(['A', 'B']));
  });
  it('is empty until the pages are known', () => {
    expect(names(menuItems([], {}))).toEqual([]);
  });
});

describe('where a link goes', () => {
  const pages = menuPages(saved);
  it.each([
    ['/u/ann/cuts', '/u/ann/cuts'], ['/u/ann/cuts/prices', '/u/ann/cuts'], ['/Preview/prices', '/Preview'], ['/draft/ann/cuts/prices', '/draft/ann/cuts'], ['/', ''], ['/prices', ''], ['/user/ann', '']
  ])('a visitor at %s is on the site at "%s"', (at, base) => expect(siteBase(at)).toBe(base));

  it.each([
    ['/', '/u/ann/cuts'], ['/prices', '/u/ann/cuts/prices'], ['/team/ann', '/u/ann/cuts/team/ann'], ['prices', '/u/ann/cuts/prices'], ['ann', '/u/ann/cuts/team/ann'],
    ['/u/ann/cuts/prices', '/u/ann/cuts/prices'], ['/shop', '/u/ann/cuts/shop'], ['/prices#fades', '/u/ann/cuts/prices#fades']
  ])('%s stays on the site', (to, there) => expect(siteLink(to, { base: '/u/ann/cuts', pages })).toBe(there));

  it('needs nothing added on the site’s own domain', () => {
    expect(siteLink('/', { pages })).toBe('/');
    expect(siteLink('/prices', { pages })).toBe('/prices');
  });
  it.each([
    ['https://example.com/a', 'https://example.com/a'], ['example.com/a', 'https://example.com/a'], ['//example.com', 'https://example.com'],
    ['mailto:ann@example.com', 'mailto:ann@example.com'], ['ann@example.com', 'mailto:ann@example.com'], ['tel:+15550100', 'tel:+15550100'], ['#prices', '#prices'],
    ['555 010 0199', 'tel:5550100199'], ['+1 (555) 010-0199', 'tel:+15550100199'], ['555.010.0199', 'tel:5550100199']
  ])('%s leaves as %s', (to, there) => expect(siteLink(to, { base: '/u/ann/cuts', pages })).toBe(there));

  it.each([['javascript:alert(1)'], [' JavaScript:alert(1)'], ['java\nscript:alert(1)'], ['data:text/html,hi'], [''], [undefined], ['https://'], ['/\\evil.example']])('%j goes nowhere', (to) => {
    expect(siteLink(to, { base: '/u/ann/cuts', pages })).toBe('');
    expect(siteLink(to, { pages })).toBe('');
  });
});

// What the owner reads under the field while they type.
it.each([
  ['', {}], ['/prices', { goes: 'Opens your page Prices' }], ['/', { goes: 'Opens your page Home' }], ['prices', { goes: 'Opens your page Prices' }],
  ['/prises', { problem: 'Your site has no page at /prises' }], ['example.com', { goes: 'Opens https://example.com' }], ['ann@example.com', { goes: 'Starts an email to ann@example.com' }],
  ['555 010 0199', { goes: 'Calls 5550100199' }], ['#prices', { goes: 'Moves to “prices” on the same page' }],
  ['javascript:alert(1)', { problem: 'Pick a page, or type a web address such as example.com' }], ['wat', { problem: 'Your site has no page at /wat' }]
])('for %j the owner is told %j', (to, told) => {
  expect(whereItGoes(to, menuPages(saved))).toEqual(told);
});

it.each([
  ['/u/ann/cuts', 'home'], ['/u/ann/cuts/', 'home'], ['/u/ann/cuts/prices', 'prices'], ['/u/ann/cuts/team/ann', 'ann'], ['/prices', 'prices'], ['/u/ann/cuts/shop', null]
])('at %s the page being read is %s', (at, key) => expect(pageKeyAt(menuPages(saved), at)).toBe(key));
