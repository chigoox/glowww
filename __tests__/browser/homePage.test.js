const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

jest.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: global.homeVisitor, loading: false }) }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push() {}, replace() {} }), usePathname: () => '/' }));

const { default: HomePage } = require('@/app/(website)/page');
const { default: ExamplePage } = require('@/app/Components/live/ExamplePage');
const { PRICING_PLANS } = require('@/lib/plans');

const draw = (one, props) => renderToStaticMarkup(React.createElement(one, props));
const linksIn = (html) => [...html.matchAll(/<a[^>]*href="(\/[^"]*)"/g)].map(([, href]) => href);
const hasScreen = (href) => {
  const [route] = href.split(/[?#]/);
  const at = route === '/' ? [''] : [route];
  return at.some((one) => ['', '/(website)', '/(website)/(Auth)'].some((group) => ['page.jsx', 'page.js'].some((file) => fs.existsSync(path.join(process.cwd(), 'app', group, one, file)))));
};

beforeEach(() => { global.homeVisitor = null; });

describe('the home page', () => {
  test('starts with a finished page for a barber', () => {
    const html = draw(HomePage);
    expect(html.match(/<h1[\s>]/g).length).toBeGreaterThanOrEqual(1);
    expect(html).toContain('Skin fade');
    expect(html).toContain('$45');
  });

  test('every link leads to a screen that exists', () => {
    const links = linksIn(draw(HomePage));
    expect(links).toEqual(expect.arrayContaining(['/templates', '/Login']));
    expect(links.filter((href) => !hasScreen(href))).toEqual([]);
  });

  test('lists every plan with its price and what it has', () => {
    const html = draw(HomePage).replace(/&#x27;/g, "'");
    for (const { name, price, features } of PRICING_PLANS) {
      expect(html).toContain(name);
      expect(html).toContain(`$${price}`);
      for (const feature of features) expect(html).toContain(feature);
    }
  });

  test('offers people with an account their dashboard', () => {
    global.homeVisitor = { uid: 'tony' };
    const links = linksIn(draw(HomePage));
    expect(links).toContain('/dashboard');
    expect(links).not.toContain('/Login');
  });
});

describe('the example page', () => {
  test('carries the name being typed', () => {
    expect(draw(ExamplePage, { details: { name: 'Tony’s', trade: 'barber' } })).toContain('Tony’s');
  });

  test('is a picture: nothing in it can be pressed or read out', () => {
    expect(draw(ExamplePage, { details: { name: '', trade: 'tattoo' } })).toMatch(/^<div[^>]*(aria-hidden="true"[^>]*inert|inert[^>]*aria-hidden="true")/);
  });
});
