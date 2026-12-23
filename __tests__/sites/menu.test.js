// The menu of a published site, as a visitor and a search engine get it.
const { readFileSync } = require('fs');
const { join } = require('path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Editor, Frame } = require('@craftjs/core');

let mockAt = '/';
jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => mockAt, useRouter: () => ({}), useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));

const { PagesProvider } = require('@/app/Components/utils/context/PagesContext');
const { MultiSelectProvider } = require('@/app/Components/utils/context/MultiSelectContext');
const { AuthProvider } = require('@/contexts/AuthContext');
const { CartProvider } = require('@/contexts/CartContext');
const { NavBar } = require('@/app/Components/user/Nav/NavBar');
const { Link } = require('@/app/Components/user/Interactive/Link');
const { Button } = require('@/app/Components/user/Interactive/Button');
const { Box } = require('@/app/Components/user/Layout/Box');
const { menuPages } = require('@/lib/siteMenu');

const PAGES = menuPages([
  { id: 'p1', isHome: true, name: 'home', path: '/' },
  { id: 'p2', name: 'Services', slug: 'services', path: '/services' },
  { id: 'p3', name: 'Beard trims', slug: 'beard-trims', path: '/beard-trims', parentKey: 'services' },
  { id: 'p4', name: 'About us', slug: 'about', path: '/about' }
]);
const node = (name, props, more) => ({ type: { resolvedName: name }, isCanvas: false, props, displayName: name, custom: {}, hidden: false, nodes: [], linkedNodes: {}, ...more });

function show(name, props, { at = '/u/annbarber/fade-room', pages = PAGES, siteName = 'Fade Room' } = {}) {
  mockAt = at;
  const resolver = { NavBar, Link, Button, Box };
  const content = {
    ROOT: node('Box', {}, { isCanvas: true, nodes: ['block'] }),
    block: node(name, { ...resolver[name].craft.props, ...props }, { parent: 'ROOT' })
  };
  return renderToStaticMarkup(
    React.createElement(AuthProvider, null, React.createElement(CartProvider, null, React.createElement(PagesProvider, { pages, siteName },
      React.createElement(Editor, { enabled: false, resolver }, React.createElement(MultiSelectProvider, null, React.createElement(Frame, { data: JSON.stringify(content) })))))));
}
// Every link in some of the page, as [where it goes, what it says].
const linksIn = (html) => [...html.matchAll(/<a ([^>]*)>(.*?)<\/a>/g)].map(([, tag, words]) => [/href="([^"]*)"/.exec(tag)?.[1], words.replace(/<[^>]+>/g, '')]);
const part = (html, tag) => new RegExp(`<${tag}[ >].*?</${tag}>`).exec(html)?.[0] || '';
const ALL = [['/u/annbarber/fade-room', 'Home'], ['/u/annbarber/fade-room/services', 'Services'], ['/u/annbarber/fade-room/beard-trims', 'Beard trims'], ['/u/annbarber/fade-room/about', 'About us']];

describe('the pages a menu lists', () => {
  test('every page is there, at its address on the site', () => {
    expect(linksIn(part(show('NavBar', { navMode: 'all-pages' }), 'nav'))).toEqual(ALL);
  });
  test("on the site's own domain the addresses start at its root", () => {
    expect(linksIn(part(show('NavBar', { navMode: 'top-level' }, { at: '/about' }), 'nav')).map(([to]) => to)).toEqual(['/', '/services', '/about']);
  });
  test('only the picked pages show, in the order they were picked', () => {
    const html = show('NavBar', { navMode: 'custom', customSelectedPages: ['about', 'services'], showHomePage: false });
    expect(linksIn(part(html, 'nav')).map(([, words]) => words)).toEqual(['About us', 'Services']);
  });
  test('the page being read is marked', () => {
    const marked = part(show('NavBar', {}, { at: '/u/annbarber/fade-room/about' }), 'nav').match(/<a [^>]*aria-current="page"[^>]*>.*?<\/a>/g);
    expect(marked).toHaveLength(1);
    expect(marked[0]).toContain('About us');
  });
  test('a page with others under it can be opened itself, and has a button that shows them', () => {
    const nav = part(show('NavBar', { navMode: 'all-pages' }), 'nav');
    expect(part(nav, 'button')).toMatch(/aria-expanded="false"/);
    expect(part(nav, 'button')).toMatch(/aria-label="Pages under Services"/);
  });
  test('the same pages are in the menu for phones', () => {
    const html = show('NavBar', { navMode: 'all-pages' });
    expect(linksIn(part(html, 'dialog'))).toEqual(ALL);
    expect(html).toMatch(/<button[^>]*aria-label="Open the menu"/);
  });
  test('without a button for phones, the links stay in view there', () => {
    const html = show('NavBar', { showMobileMenu: false });
    expect(html).not.toMatch(/Open the menu/);
    expect(html).not.toMatch(/site-menu-links\{display:none/);
  });
});

describe('the logo', () => {
  test('leads home', () => {
    expect(linksIn(show('NavBar', { logo: { type: 'text', content: 'Fades by Ann' } }))[0]).toEqual(['/u/annbarber/fade-room', 'Fades by Ann']);
  });
  test('is the name of the site until the owner writes one, also where "Brand" was saved', () => {
    for (const content of ['', 'Brand']) expect(linksIn(show('NavBar', { logo: { type: 'text', content } }))[0][1]).toBe('Fade Room');
  });
  test('a picture says whose it is to people who cannot see it', () => {
    expect(show('NavBar', { logo: { type: 'image', content: 'https://example.com/logo.png' } })).toMatch(/<img[^>]*alt="Fade Room"/);
  });
});

describe('the button beside the pages', () => {
  const button = (action) => linksIn(show('NavBar', { ctaButton: { show: true, text: 'Book now', action } })).filter(([, words]) => words === 'Book now');
  test('goes to a page here or another website', () => {
    expect(button('/about')[0]).toEqual(['/u/annbarber/fade-room/about', 'Book now']);
    expect(button('https://example.com/book')[0]).toEqual(['https://example.com/book', 'Book now']);
  });
  test('waits for somewhere to go before visitors see it', () => {
    expect(button('')).toEqual([]);
    expect(button('javascript:alert(1)')).toEqual([]);
  });
  test('has the same corners as the links beside it', () => {
    const corners = (borderRadius) => /--link-radius:([^;"]*)/.exec(show('NavBar', { navItemStyles: { borderRadius } }))?.[1];
    expect([corners(0), corners(6)]).toEqual(['0px', '6px']);
    expect(readFileSync(join(process.cwd(), 'app/Components/user/Nav/menu.css'), 'utf8')).toMatch(/\.site-menu-button {[^}]*border-radius: var\(--link-radius/);
  });
});

describe('the look an owner chose', () => {
  test('no space around the menu means none', () => {
    const html = show('NavBar', { layout: { padding: { top: 0, right: 0, bottom: 0, left: 0 } } });
    expect(/<[^>]*class="site-menu[ "][^>]*>/.exec(html)[0]).toMatch(/padding:0(px)? 0(px)? 0(px)? 0(px)?;/);
  });
  test('the cart is there wherever the logo is', () => {
    for (const logoPosition of ['left', 'center', 'right']) expect(show('NavBar', { logoPosition })).toMatch(/aria-label="Open cart/);
    expect(show('NavBar', { cart: { enabled: false } })).not.toMatch(/Open cart/);
  });
});

describe('a link on the page', () => {
  const to = (href, where) => linksIn(show('Link', { href, text: 'Go' }, where))[0][0];
  test('to a page here stays on the site', () => {
    expect(to('/about')).toBe('/u/annbarber/fade-room/about');
    expect(to('/about', { at: '/' })).toBe('/about');
    expect(to('about')).toBe('/u/annbarber/fade-room/about');
  });
  test('to somewhere else goes there', () => {
    expect(to('https://example.com')).toBe('https://example.com');
    expect(to('example.com/prices')).toBe('https://example.com/prices');
    expect(to('mailto:ann@example.com')).toBe('mailto:ann@example.com');
    expect(to('javascript:alert(1)')).toBeUndefined();
  });
});

describe('a button on the page', () => {
  const button = (props, where) => {
    const html = show('Button', { text: 'Book now', ...props }, where);
    const [, tag, attributes] = /<(a|button)\b([^>]*)>(?:(?!<\1).)*?Book now/.exec(html) || [];
    return { tag, to: /href="([^"]*)"/.exec(attributes)?.[1], attributes };
  };
  test('that opens a page here is a link to it', () => {
    expect(button({ navigationType: 'internal', navigationPage: '/about' })).toMatchObject({ tag: 'a', to: '/u/annbarber/fade-room/about' });
    expect(button({ navigationType: 'internal', navigationPage: 'about' }, { at: '/' })).toMatchObject({ tag: 'a', to: '/about' });
  });
  test('that opens another website is a link to it, in a new tab when its owner wants that', () => {
    expect(button({ navigationType: 'external', navigationUrl: 'example.com' })).toMatchObject({ tag: 'a', to: 'https://example.com' });
    const { attributes } = button({ navigationType: 'external', navigationUrl: 'https://example.com', openInNewTab: true });
    expect(attributes).toContain('target="_blank"');
    expect(attributes).toContain('rel="noopener noreferrer"');
  });
  test('that moves down the page is a link to that part', () => {
    expect(button({ navigationType: 'scroll', scrollTarget: 'prices' })).toMatchObject({ tag: 'a', to: '#prices' });
  });
  test('that does something else, or goes nowhere, is a button people can reach without a mouse', () => {
    expect(button({ navigationType: 'none' }).tag).toBe('button');
    expect(button({ navigationType: 'external', navigationUrl: 'javascript:alert(1)' }).tag).toBe('button');
  });
  test('shows where the keyboard is', () => {
    expect(button({ navigationType: 'none' }).attributes).not.toContain('outline');
  });
});

describe('a link on the page', () => {
  test('opens a page of the site in the same tab, and other websites as its owner chose', () => {
    expect(show('Link', { href: '/about', target: '_blank' })).not.toContain('_blank');
    expect(show('Link', { href: 'https://example.com', target: '_blank' })).toContain('target="_blank"');
  });
  test('is read out as its words, not its address', () => {
    expect(show('Link', { href: 'https://example.com', text: 'Our shop' })).not.toContain('aria-label');
  });
});

describe('the cart', () => {
  const drawer = (html) => html.slice(html.indexOf('aria-label="Your cart"') - 200);
  test('leaves no trace on the page while it is closed, and nothing in it can be reached', () => {
    const closed = drawer(show('NavBar', {}));
    expect(closed).toMatch(/<aside[^>]*style="[^"]*visibility:hidden/);
    expect(/<aside[^>]*>/.exec(closed)[0]).not.toContain('box-shadow');
  });
  test('has a button big enough to tap', () => {
    const [button] = show('NavBar', {}).match(/<button[^>]*aria-label="Open cart[^"]*"[^>]*>/);
    expect(button).toMatch(/min-width:44px/);
    expect(button).toMatch(/min-height:44px/);
  });
});
