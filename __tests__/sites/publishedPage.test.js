// The page a visitor gets, straight from the server.
const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));
jest.mock('next/headers', () => ({ headers: async () => new Headers(global.sentWith) }));
jest.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT FOUND'); }, usePathname: () => '/' }));
// The full version needs a browser; here it only matters what it is given.
jest.mock('@/app/Components/live/FullPageLater', () => ({ __esModule: true, default: (props) => { global.givenToFull = props; return 'the full version'; } }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { newPage } = require('@/lib/sites');
const { buildPage } = require('@/lib/pageBuilder');
const { exampleFor } = require('@/lib/examplePages');
const { default: Page, generateMetadata } = require('@/app/u/[username]/[site]/[[...slug]]/page');

const site = (fields) => ({ userId: 'ann', isPublished: true, createdAt: new Date(1), ...fields });
const page = (id, content, fields) => ({ ...newPage({ name: id, content, ...fields }), id, createdAt: new Date(1), ...fields });
const block = (resolvedName, props = {}, more = {}) => ({ type: { resolvedName }, props, nodes: [], linkedNodes: {}, parent: 'ROOT', ...more });
const words = (text, more = {}) => ({ ROOT: block('Root', {}, { nodes: ['t', ...Object.keys(more)], parent: null, isCanvas: true }), t: block('Text', { text }), ...more });

beforeEach(() => {
  global.sentWith = {};
  global.givenToFull = null;
  firebase.adminDb = createFakeFirestore({
    'users/ann': { username: 'ann' },
    'users/ann/sites/live': site({ name: 'Fade Room', subdomain: 'faderoom' }),
    'users/ann/sites/live/pages/home': page('home', buildPage({ ...exampleFor('barber'), name: 'Fade Room', trade: 'barber', look: 'sign' }), { isHome: true }),
    'users/ann/sites/live/pages/Prices': page('Prices', words('Skin fade, 35 dollars and worth every one of them'), { seoTitle: 'Prices' }),
    'users/ann/sites/live/pages/clip': page('clip', words('Watch', { v: block('Video', { videoSrc: 'https://youtu.be/abc' }), p: block('Paragraph', { content: '<p onclick="steal()">Hi</p>' }) })),
    'users/ann/sites/live/pages/empty': page('empty', { ROOT: block('Root', {}, { isCanvas: true, parent: null }) }),
    'users/ann/sites/draft': site({ name: 'Draft', subdomain: 'draft', isPublished: false }),
    'users/ann/sites/draft/pages/home': page('home', words('Secret'), { isHome: true })
  });
});
const params = (slug, name = 'faderoom') => ({ params: Promise.resolve({ username: 'ann', site: name, slug }) });
const visit = async (...where) => renderToStaticMarkup(await Page(params(...where)));

test('the words are in the page itself, for search engines and slow phones', async () => {
  const html = await visit();
  expect(html).toMatch(/<h1[^>]*>.*Fade Room/);
  expect(global.givenToFull).toBeNull();
});

test('other pages open at their own address', async () => {
  expect(await visit(['Prices'])).toContain('Skin fade, 35 dollars');
});

test('menu links stay on the site, wherever it is being read', async () => {
  await firebase.adminDb.doc('users/ann/sites/live/pages/home').update({ content: newPage({ name: 'x', content: words('Hi', { m: block('NavBar', { cart: { enabled: false } }) }) }).content });
  expect(await visit()).toContain('href="/u/ann/faderoom/prices"');
  global.sentWith = { 'x-own-address': '1' };
  expect(await visit()).toContain('href="/prices"');
});

test('a page with something only the full version can show gets that, cleaned', async () => {
  expect(await visit(['clip'])).toContain('the full version');
  expect(global.givenToFull).toMatchObject({ site: { id: 'live', userId: 'ann', name: 'Fade Room', isPublished: true }, pageId: 'clip' });
  expect(global.givenToFull.nodes.p.props.content).toBe('<p>Hi</p>');
});

test("a button's own code only runs at the site's own address, never beside our sign-in", async () => {
  await firebase.adminDb.doc('users/ann/sites/live/pages/clip').update({ content: newPage({ name: 'x', content: words('Hi', { b: block('Button', { text: 'Go', customScript: 'steal()' }) }) }).content });
  expect(await visit(['clip'])).toContain('Go');
  expect(global.givenToFull).toBeNull();
  global.sentWith = { 'x-own-address': '1' };
  await visit(['clip']);
  expect(global.givenToFull.nodes.b.props.customScript).toBe('steal()');
});

test('a page nobody has filled in says so', async () => {
  expect(await visit(['empty'])).toMatch(/nothing here yet/i);
});

test.each([[['nowhere'], 'faderoom'], [undefined, 'nosite'], [undefined, 'draft']])('%j on %s is not found', async (slug, name) => {
  await expect(visit(slug, name)).rejects.toThrow('NOT FOUND');
});

test('the browser tab and search results name the page and the business', async () => {
  const title = async (...where) => (await generateMetadata(params(...where))).title;
  expect(await title()).toBe('Fade Room');
  expect(await title(['Prices'])).toBe('Prices | Fade Room');
  await firebase.adminDb.doc('users/ann/sites/live/pages/Prices').update({ seoTitle: 'What a haircut costs' });
  expect(await title(['Prices'])).toBe('What a haircut costs');
});

test('search results describe the page in its own words until the owner writes something', async () => {
  const about = async (...where) => (await generateMetadata(params(...where))).description;
  expect(await about(['Prices'])).toBe('Skin fade, 35 dollars and worth every one of them');
  expect(await about(['empty'])).toBeUndefined();
  await firebase.adminDb.doc('users/ann/sites/live').update({ seoDescription: 'Barbers in Leeds' });
  expect(await about(['Prices'])).toBe('Barbers in Leeds');
});

test("a link to the page shows one of its own photos until the owner picks one", async () => {
  const shown = async (...where) => (await generateMetadata(params(...where))).openGraph.images;
  expect(await shown(['Prices'])).toBeUndefined();
  await firebase.adminDb.doc('users/ann/sites/live/pages/Prices').update({ content: newPage({ name: 'x', content: words('Hi', { i: block('Image', { src: 'https://pictures.example/1.jpg' }) }) }).content });
  expect(await shown(['Prices'])).toEqual([{ url: 'https://pictures.example/1.jpg' }]);
  await firebase.adminDb.doc('users/ann/sites/live').update({ seoImage: 'https://pictures.example/best.jpg' });
  expect(await shown(['Prices'])).toEqual([{ url: 'https://pictures.example/best.jpg' }]);
});

// Follows what reaches the browser: a file marked 'use client', and all it pulls in. An import()
// is only fetched when it's needed, so it doesn't count.
test('a visit brings none of the editor, the component library or the database', () => {
  const at = path.join(__dirname, '../..');
  const seen = new Set();
  const packages = new Set();
  const read = (file, within = false) => {
    const code = fs.readFileSync(file, 'utf8');
    const inBrowser = within || /^\s*['"]use client['"]/.test(code);
    if (seen.has(`${file} ${inBrowser}`)) return;
    seen.add(`${file} ${inBrowser}`);
    for (const [, from] of code.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)) {
      if (!/^(@\/|\.)/.test(from)) { if (inBrowser) packages.add(from); continue; }
      const start = from.startsWith('@/') ? path.join(at, from.slice(2)) : path.resolve(path.dirname(file), from);
      const found = ['', '.js', '.jsx'].map((end) => start + end).find((one) => fs.existsSync(one) && fs.statSync(one).isFile());
      if (found && !/\.css$/.test(found)) read(found, inBrowser);
    }
  };
  const here = 'app/u/[username]/[site]';
  ['app/layout.js', `${here}/layout.js`, `${here}/[[...slug]]/page.jsx`].forEach((file) => read(path.join(at, file)));
  expect([...packages].filter((name) => !/^(react|next)(\/|$)/.test(name))).toEqual([]);
});
