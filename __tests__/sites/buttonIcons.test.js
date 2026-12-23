// A button's picture is drawn on the server, so visitors don't download 800 of them for one.
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => '/', useRouter: () => ({}) }));

const { withIcons } = require('@/lib/buttonIcons');
const { default: PageView, canDraw } = require('@/app/Components/live/PageView');

const node = (resolvedName, props = {}, more = {}) => ({ type: { resolvedName }, isCanvas: false, props, parent: 'ROOT', nodes: [], linkedNodes: {}, ...more });
const pageWith = (props) => ({ ROOT: node('Root', {}, { isCanvas: true, parent: null, nodes: ['b'] }), b: node('Button', props) });
const drawn = async (props) => {
  const nodes = await withIcons(pageWith(props));
  expect(canDraw(nodes)).toBe(true);
  return renderToStaticMarkup(React.createElement(PageView, { nodes, site: { pages: [], base: '', at: '' } }));
};

test('the picture stands before the words, or after them when asked', async () => {
  expect(await drawn({ text: 'Call us', showIcon: true, iconName: 'PhoneOutlined' })).toMatch(/<button[^>]*><svg[^>]*viewBox="64 64 896 896"[^>]*aria-hidden="true"[^>]*><path d="M[^"]+"[^>]*><\/path><\/svg><span>Call us<\/span><\/button>/);
  expect(await drawn({ text: 'Call us', showIcon: true, iconName: 'PhoneOutlined', iconPosition: 'after' })).toMatch(/<span>Call us<\/span><svg/);
});

test('a two-tone picture keeps both its colours', async () => {
  const html = await drawn({ text: 'Home', showIcon: true, iconName: 'HomeTwoTone' });
  expect(new Set(html.match(/fill="#[0-9a-f]+"/gi)).size).toBe(2);
});

test('a button that is only a picture still says what it is', async () => {
  expect(await drawn({ text: '', showIcon: true, iconName: 'ShoppingCartOutlined' })).toContain('aria-label="Shopping cart"');
  expect(await drawn({ text: '', showIcon: true, iconName: 'ShoppingCartOutlined', ariaLabel: 'Your basket' })).toContain('aria-label="Your basket"');
});

test('a picture nobody knows is left out', async () => {
  for (const iconName of ['Nonsense', 'constructor', '__proto__', 'default']) expect(await drawn({ text: 'Go', showIcon: true, iconName })).toMatch(/<button[^>]*><span>Go<\/span><\/button>/);
});

test('a drawing only ever comes from us, not from the saved page', async () => {
  expect(await drawn({ text: 'Go', showIcon: false, iconDrawing: { attrs: {}, children: [{ tag: 'script', attrs: {} }] } })).not.toContain('<script');
  expect(await drawn({ text: 'Go', showIcon: true, iconName: 'Nonsense', iconDrawing: { attrs: {}, children: [{ tag: 'script', attrs: {} }] } })).not.toContain('<script');
});

test('a page without pictures on its buttons is handed back as it was', async () => {
  const page = pageWith({ text: 'Go' });
  expect(await withIcons(page)).toEqual(pageWith({ text: 'Go' }));
  expect(await withIcons(null)).toBeNull();
});
