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

const SLIDES = [
  { type: 'image', url: 'https://pictures.example/1.jpg', alt: 'A skin fade', caption: '<b>Skin fade</b>', captionPosition: 'top-left' },
  { type: 'video', url: 'https://youtu.be/dQw4w9WgXcQ' }, { type: 'video', url: 'https://files.example/cut.mp4' }
];
const SHOWN = {
  name: 'Fade House', behind: '#101010', booking: 'https://boox.ed5enterprise.com/fadehouse/Booking',
  services: [{ name: 'Skin fade', price: '$45', time: '45 min', about: 'With a razor', kind: 'Cuts' }, { name: 'Shave', price: '$30', time: '', about: '', kind: 'Beards' }], addOns: [{ name: 'Eyebrows', price: '$10', time: '', about: '', kind: '' }]
};
test.each([
  ['a booking block', { b: node('Booking', { ...blocks.Booking?.craft.props, shown: SHOWN }) }],
  ['a booking block in tiles, with a look of its own', { b: node('Booking', { shown: SHOWN, layout: 'tiles', backgroundColor: '#101010', color: '#ffffff', fontSize: '24px', priceFont: 'Anton', lineWidth: 8, paddingTop: '40px', buttonColor: '#c8102e' }) }],
  ['a YouTube video', { v: node('Video', { ...blocks.Video.craft.props, videoSrc: 'https://youtu.be/dQw4w9WgXcQ', width: '100%', rotate: 3 }) }],
  ['a video file', { v: node('Video', { videoSrc: 'https://files.example/cut.mp4', poster: 'https://files.example/cut.jpg', loop: true, id: 'cut' }) }],
  ['a slideshow', { c: node('Carousel', { ...blocks.Carousel.craft.props, slides: SLIDES }) }],
  ['a slideshow that turns by itself, with a block on top', { c: node('Carousel', { slides: SLIDES.slice(0, 2), autoplay: true, transition: 'fade', showDots: false }, { nodes: ['t'], isCanvas: true }), t: node('Text', { text: 'Our work' }, { parent: 'c' }) }]
])('%s is the same as in the editor', (_, inside) => {
  const page = pageOf(inside);
  expect(canDraw(page)).toBe(true);
  expect(parts(forVisitors(page))).toEqual(parts(inEditor(page)));
});

test('a slideshow shows its first slide, and can be read and worked without seeing it', () => {
  const html = forVisitors(pageOf({ c: node('Carousel', { slides: SLIDES }) }));
  const slides = [...html.matchAll(/<div role="group"[^>]*>/g)].map(([slide]) => slide);
  expect(slides.map((slide) => /aria-label="([^"]*)"/.exec(slide)[1])).toEqual(['1 of 3', '2 of 3', '3 of 3']);
  expect(slides.map((slide) => / inert/.test(slide))).toEqual([false, true, true]);
  expect(html).toContain('alt="A skin fade"');
  for (const name of ['Previous slide', 'Next slide', 'Show slide 1', 'Show slide 3']) expect(html).toContain(`aria-label="${name}"`);
});

test('only the slide on show loads a player', () => {
  expect(forVisitors(pageOf({ c: node('Carousel', { slides: SLIDES }) }))).not.toMatch(/<iframe|<video/);
  expect(forVisitors(pageOf({ c: node('Carousel', { slides: SLIDES.slice(1) }) }))).toMatch(/<iframe[^>]*dQw4w9WgXcQ/);
});

test("the dots never cover a caption or a video's own buttons", () => {
  const captioned = (slides, more) => forVisitors(pageOf({ c: node('Carousel', { slides: slides.map((slide) => ({ ...slide, caption: 'Fade', captionPosition: 'bottom-left' })), ...more }) }));
  const pictures = [SLIDES[0], SLIDES[0]];
  expect(captioned(pictures)).toMatch(/class="slides-dots" style="bottom:10px"/);
  expect(captioned(pictures)).toContain('bottom:44px');
  expect(captioned(pictures, { showDots: false })).toContain('bottom:20px');
  expect(captioned([...pictures, SLIDES[2]])).toMatch(/class="slides-dots" style="top:10px"/);
  expect(captioned([...pictures, SLIDES[2]])).toContain('bottom:20px');
});

test('one slide needs no buttons to move', () => {
  expect(forVisitors(pageOf({ c: node('Carousel', { slides: SLIDES.slice(0, 1) }) }))).not.toContain('<button');
});

test('a video that starts by itself starts silent, or browsers would not let it', () => {
  expect(forVisitors(pageOf({ v: node('Video', { videoSrc: 'https://files.example/cut.mp4', autoplay: true }) }))).toMatch(/<video[^>]* muted=""/);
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
