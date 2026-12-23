// The page visitors get, drawn without the editor's own code.
const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Editor, Frame } = require('@craftjs/core');

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => '/u/ann/fade-room', useRouter: () => ({}), useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));

const { buildPage } = require('@/lib/pageBuilder');
const { LOOKS } = require('@/lib/pageLooks');
const { phoneReady } = require('@/lib/phoneLayout');
const { menuPages } = require('@/lib/siteMenu');
const { blocks } = require('@/app/Components/user/blocks');
const { PagesProvider } = require('@/app/Components/utils/context/PagesContext');
const { MultiSelectProvider } = require('@/app/Components/utils/context/MultiSelectContext');
const { AuthProvider } = require('@/contexts/AuthContext');
const { CartProvider } = require('@/contexts/CartContext');
const { default: PageView, canDraw } = require('@/app/Components/live/PageView');

const FADE_ROOM = {
  name: 'Fade Room', trade: 'barber', headline: '', intro: 'Walk in or book ahead.', about: 'Two chairs and a kettle.\n\nOpen since the spring.', bookingLink: 'https://book.example/fade',
  services: [{ name: 'Skin fade', price: '35', minutes: '45', note: 'Finished with a razor' }, { name: 'Line up', price: '', minutes: 20, note: '' }],
  hours: [{ days: 'Tuesday to Friday', times: '9 to 6' }], phone: '(555) 010-0199', email: 'hello@faderoom.example', address: '12 Mill Road, Leeds',
  links: [{ label: 'Instagram', to: 'https://instagram.com/faderoom' }], photos: ['https://pictures.example/1.jpg', 'https://pictures.example/2.jpg', 'https://pictures.example/3.jpg']
};
const site = { pages: menuPages([{ name: 'Home', isHome: true }, { name: 'Prices' }]), siteName: 'Fade Room', base: '/u/ann/fade-room', at: '/u/ann/fade-room' };

const inEditor = (nodes) => renderToStaticMarkup(
  React.createElement(AuthProvider, null, React.createElement(CartProvider, null, React.createElement(PagesProvider, { pages: site.pages, siteName: site.siteName },
    React.createElement(Editor, { enabled: false, resolver: blocks }, React.createElement(MultiSelectProvider, null, React.createElement(Frame, { data: JSON.stringify(nodes) })))))));
const forVisitors = (nodes) => renderToStaticMarkup(React.createElement(PageView, { nodes, site }));

// What only the editor reads.
const plain = (html) => html
  .replace(/ (data-gl-canvas|data-component|data-craft-id|data-cy|data-editor|data-craft-node-id)="[^"]*"/g, '')
  .replace(/ draggable="false"/g, '')
  .replace(/class="([^"]*)"/g, (_, names) => { const left = names.split(/\s+/).filter((name) => name && name !== 'gl-canvas' && !name.startsWith('nodeID-')).join(' '); return left ? `class="${left}"` : ''; })
  .replace(/\s+/g, ' ').replace(/ >/g, '>');
const parts = (html) => plain(html).replace(/></g, '>\n<').split('\n');

const node = (resolvedName, props = {}, more = {}) => ({ type: { resolvedName }, isCanvas: false, props, displayName: resolvedName, custom: {}, parent: 'ROOT', nodes: [], linkedNodes: {}, hidden: false, ...more });
const pageOf = (inside) => ({ ROOT: node('Root', { canvas: true }, { isCanvas: true, parent: null, nodes: Object.keys(inside).filter((id) => inside[id].parent === 'ROOT') }), ...inside });

beforeAll(() => { jest.spyOn(console, 'log').mockImplementation(() => {}); jest.spyOn(console, 'error').mockImplementation(() => {}); });
afterAll(() => jest.restoreAllMocks());

test.each(Object.keys(LOOKS))('a page in the look "%s" is the same as in the editor', (look) => {
  const page = phoneReady(buildPage({ ...FADE_ROOM, look }));
  expect(canDraw(page)).toBe(true);
  expect(parts(forVisitors(page))).toEqual(parts(inEditor(page)));
});

test('blocks as they are first dropped are the same as in the editor', () => {
  const page = pageOf(Object.fromEntries(['Box', 'FlexBox', 'GridBox', 'Text', 'Paragraph', 'Link', 'Image', 'Button'].map((name) => [name, node(name, blocks[name].craft?.props || {})])));
  expect(parts(forVisitors(page))).toEqual(parts(inEditor(page)));
});

test('a question with words of its own shows them, once', () => {
  const page = pageOf({
    form: node('Form', {}, { linkedNodes: { form_drop_area: 'area' } }),
    area: node('FormInputDropArea', {}, { parent: 'form', isCanvas: true, nodes: ['q'] }),
    q: node('FormInput', { labelText: 'Email', inputType: 'email' }, { parent: 'area', linkedNodes: { 'label-q': 'words' } }),
    words: node('Text', { text: 'Where can I reach you?' }, { parent: 'q' })
  });
  expect(parts(forVisitors(page))).toEqual(parts(inEditor(page)));
  expect(forVisitors(page).match(/Where can I reach you\?/g)).toHaveLength(1);
});

test.each([['the fast version', forVisitors], ['the full version', inEditor]])('a link written inside a paragraph can be pressed, drawn by %s', (_, drawn) => {
  const html = drawn(pageOf({ about: node('Paragraph', { content: '<p>See <a href="https://faderoom.example/prices">our prices</a></p>' }) }));
  expect(html).toContain('<a href="https://faderoom.example/prices">our prices</a>');
  expect(html).not.toContain('pointer-events:none');
});

test('a picture that never chose a photo does not borrow a stranger\'s', () => {
  const page = pageOf({ photo: node('Image', { ...blocks.Image.craft.props }) });
  [forVisitors(page), inEditor(page)].forEach((html) => expect(html).not.toMatch(/src="https?:/));
});

test('a block its owner hid stays hidden', () => {
  expect(forVisitors(pageOf({ a: node('Text', { text: 'Old prices' }, { hidden: true }), b: node('Text', { text: 'New prices' }) }))).not.toContain('Old prices');
});

test.each([
  ['a shop block', { a: node('ShopFlexBox') }],
  ['a block nobody knows', { a: node('Mystery') }],
  ['words that follow a setting', { a: node('Text', { text: 'Hi', textBindingPath: 'shop.name' }) }],
  ['a button that runs a script', { a: node('Button', { text: 'Go', customScript: 'alert(1)' }) }],
  ['a button that changes other blocks', { a: node('Button', { text: 'Go', controls: [{ prop: 'color' }] }) }],
  ['a button with a picture', { a: node('Button', { text: 'Go', showIcon: true, iconName: 'HomeOutlined' }) }],
  ['a menu with a cart', { a: node('NavBar') }]
])('a page with %s is left to the full version', (_, inside) => {
  expect(canDraw(pageOf(inside))).toBe(false);
});

test('visitors never download the editor', () => {
  const seen = new Set();
  const packages = new Set();
  const follow = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const [, from] of fs.readFileSync(file, 'utf8').matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)) {
      const start = from.startsWith('@/') ? path.join(process.cwd(), from.slice(2)) : from.startsWith('.') ? path.resolve(path.dirname(file), from) : null;
      if (!start) { packages.add(from); continue; }
      const found = ['', '.js', '.jsx'].map((end) => start + end).find((one) => fs.existsSync(one) && fs.statSync(one).isFile());
      if (found && !found.endsWith('.css')) follow(found);
    }
  };
  follow(path.join(process.cwd(), 'app/Components/live/PageView.jsx'));
  expect([...packages].filter((name) => !['react', 'next/navigation'].includes(name))).toEqual([]);
});
