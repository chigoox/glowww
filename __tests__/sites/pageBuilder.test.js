// A finished page made from what somebody typed about their business.
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Editor, Frame } = require('@craftjs/core');

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => '/u/ann/fade-room', useRouter: () => ({}), useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));

const { buildPage } = require('@/lib/pageBuilder');
const { LOOKS, TRADES } = require('@/lib/pageLooks');
const { fieldsIn } = require('@/lib/formFields');
const { editorPage, unknownBlocks } = require('@/lib/editorPage');
const { phoneReady } = require('@/lib/phoneLayout');
const { contrast } = require('@/lib/readable');
const { blocks } = require('@/app/Components/user/blocks');
const { PagesProvider } = require('@/app/Components/utils/context/PagesContext');
const { MultiSelectProvider } = require('@/app/Components/utils/context/MultiSelectContext');
const { AuthProvider } = require('@/contexts/AuthContext');
const { CartProvider } = require('@/contexts/CartContext');

const looks = Object.keys(LOOKS);
const FADE_ROOM = {
  name: 'Fade Room', trade: 'barber', headline: '', intro: 'Walk in or book ahead.', about: 'Two chairs and a kettle.\n\nOpen since the spring.',
  services: [{ name: 'Skin fade', price: '35', minutes: '45', note: 'Finished with a razor' }, { name: 'Beard trim', price: 'From $15', minutes: '', note: '' }, { name: 'Line up', price: '', minutes: 20, note: '' }],
  hours: [{ days: 'Tuesday to Friday', times: '9 to 6' }, { days: 'Saturday', times: '8 to 4' }],
  phone: '(555) 010-0199', email: 'hello@faderoom.example', address: '12 Mill Road, Leeds',
  links: [{ label: 'Instagram', to: 'https://instagram.com/faderoom' }], photos: ['https://pictures.example/1.jpg', 'https://pictures.example/2.jpg', 'https://pictures.example/3.jpg']
};

const words = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|').replace(/&amp;/g, '&').replace(/&#x27;/g, '’');
function draw(page) {
  return renderToStaticMarkup(
    React.createElement(AuthProvider, null, React.createElement(CartProvider, null, React.createElement(PagesProvider, { pages: [{ key: 'home', name: 'Home', path: '/', isHome: true }], siteName: 'Fade Room' },
      React.createElement(Editor, { enabled: false, resolver: blocks }, React.createElement(MultiSelectProvider, null, React.createElement(Frame, { data: JSON.stringify(phoneReady(page)) })))))));
}
const linksIn = (html) => [...html.matchAll(/<a ([^>]*)>(.*?)<\/a>/gs)].map(([, tag, said]) => [/href="([^"]*)"/.exec(tag)?.[1].replace(/&amp;/g, '&'), said.replace(/<[^>]+>/g, '').trim()]);
const headings = (html, level) => [...html.matchAll(new RegExp(`<h${level}[^>]*>(.*?)</h${level}>`, 'gs'))].map(([, said]) => words(said).replace(/\|/g, ''));

beforeAll(() => { jest.spyOn(console, 'log').mockImplementation(() => {}); jest.spyOn(console, 'error').mockImplementation(() => {}); });
afterAll(() => jest.restoreAllMocks());

describe.each(looks)('a page in the look "%s"', (look) => {
  const page = buildPage({ ...FADE_ROOM, look });

  test('is one whole page the editor can open', () => {
    const reached = new Set();
    const walk = (id, parent) => {
      expect(page[id]).toBeDefined();
      expect(page[id].parent ?? null).toBe(parent);
      reached.add(id);
      [...page[id].nodes, ...Object.values(page[id].linkedNodes)].forEach((child) => walk(child, id));
    };
    walk('ROOT', null);
    expect([...reached].sort()).toEqual(Object.keys(page).sort());
    expect(unknownBlocks(editorPage(page), Object.keys(blocks))).toEqual([]);
  });

  test('says everything it was told', () => {
    const said = words(draw(page));
    for (const part of ['Fade Room', 'Walk in or book ahead.', 'Two chairs and a kettle.', 'Open since the spring.', 'Skin fade', '$35', '45 min', 'Finished with a razor', 'From $15', '20 min', 'Tuesday to Friday', '9 to 6', '(555) 010-0199', 'hello@faderoom.example', '12 Mill Road, Leeds', 'Instagram']) expect(said).toContain(part);
    const html = draw(page);
    for (const photo of FADE_ROOM.photos) expect(html).toContain(photo);
  });

  test('has one main heading, and a heading for each part', () => {
    const html = draw(page);
    expect(headings(html, 1)).toEqual(['Fade Room']);
    expect(headings(html, 2)).toEqual(expect.arrayContaining(['Prices', 'Opening hours']));
  });

  test('has words that can be read on what is behind them, whatever color is picked', () => {
    for (const color of [undefined, '#ffffff', '#000000', '#ffd21f', '#8a8a8a', '#c8102e']) {
      const made = buildPage({ ...FADE_ROOM, look, color });
      const behind = (id) => { const { backgroundColor } = made[id].props; return backgroundColor && backgroundColor !== 'transparent' ? backgroundColor : behind(made[id].parent); };
      const hard = Object.entries(made).filter(([, { type }]) => ['Text', 'Link', 'Button'].includes(type.resolvedName))
        .filter(([id, { props }]) => contrast(props.color, behind(id)) < (parseFloat(props.fontSize) >= 24 ? 3 : 4.5))
        .map(([id, { props }]) => `${color}: ${id} ${props.color} on ${behind(id)}`);
      expect(hard).toEqual([]);
    }
  });

  test('shows only what it was told', () => {
    const html = draw(buildPage({ name: 'Fade Room', look }));
    const said = words(html);
    for (const part of ['Prices', 'Services', 'About', 'Opening hours', 'Find us', '$', 'undefined', 'Lorem', 'Edit this', 'Click', 'Example']) expect(said).not.toContain(part);
    expect(html).not.toMatch(/<img/);
    expect(said).toContain('Fade Room');
  });
});

test('booking goes to the booking page, and to the form when there isn’t one', () => {
  const booked = linksIn(draw(buildPage({ ...FADE_ROOM, bookingLink: 'boox.example/faderoom' }))).filter(([, said]) => said === 'Book now');
  expect(booked.length).toBeGreaterThan(1);
  expect(new Set(booked.map(([to]) => to))).toEqual(new Set(['https://boox.example/faderoom']));

  const html = draw(buildPage(FADE_ROOM));
  const asked = linksIn(html).filter(([, said]) => said === 'Get in touch');
  expect(asked.length).toBeGreaterThan(1);
  expect(new Set(asked.map(([to]) => to))).toEqual(new Set(['#contact']));
  expect(html).toContain('id="contact"');
});

test('a booking address that can’t be followed is left out', () => {
  expect(linksIn(draw(buildPage({ ...FADE_ROOM, bookingLink: 'javascript:alert(1)' }))).some(([, said]) => said === 'Book now')).toBe(false);
});

test('phone, email, address and links can be pressed', () => {
  const to = linksIn(draw(buildPage(FADE_ROOM))).map(([where]) => where);
  expect(to).toEqual(expect.arrayContaining(['tel:5550100199', 'mailto:hello@faderoom.example', 'https://www.google.com/maps/search/?api=1&query=12%20Mill%20Road%2C%20Leeds', 'https://instagram.com/faderoom']));
});

test('someone with a VoidCard can be saved to a phone', () => {
  const saving = (card) => linksIn(draw(buildPage({ ...FADE_ROOM, card }))).filter(([, said]) => said === 'Save my contact').map(([to]) => to);
  expect(saving('tony')).toEqual(['https://vcard.ed5enterprise.com/u/tony/vcard.vcf']);
  expect(saving('')).toEqual([]);
  expect(saving('../api')).toEqual([]);
});

test('the form asks what is needed to answer', () => {
  const page = buildPage(FADE_ROOM);
  const [form] = Object.keys(page).filter((id) => page[id].type.resolvedName === 'Form');
  expect(fieldsIn((id) => page[id], form).map(({ label, type, required }) => [label, type, required])).toEqual([['Your name', 'text', true], ['Email', 'email', true], ['Phone', 'tel', false], ['Message', 'textarea', true]]);
});

test('a price list without a single price is a list of services', () => {
  const html = draw(buildPage({ ...FADE_ROOM, services: [{ name: 'Portraits' }, { name: 'Cover-ups' }] }));
  expect(headings(html, 2)).toContain('Services');
  expect(headings(html, 2)).not.toContain('Prices');
});

test('a headline leads when there is one, and the name stays in the menu', () => {
  const html = draw(buildPage({ ...FADE_ROOM, headline: 'Sharp cuts on Mill Road' }));
  expect(headings(html, 1)).toEqual(['Sharp cuts on Mill Road']);
  expect(words(html)).toContain('Fade Room');
});

test('without an introduction it says what the place is and where', () => {
  expect(words(draw(buildPage({ ...FADE_ROOM, intro: '' })))).toContain('Barber shop at 12 Mill Road, Leeds');
  expect(words(draw(buildPage({ ...FADE_ROOM, intro: '', address: '' })))).toContain('|Barber shop|');
});

test('half-filled lines and stray spaces are left out', () => {
  const page = buildPage({ name: '  Fade Room ', services: [{ name: ' ', price: '10' }, null, { name: ' Fade ', price: ' 20 ' }], hours: [{ days: '', times: '' }], links: [{ label: 'Insta', to: '' }], photos: ['', 'nonsense', 'https://pictures.example/1.jpg'] });
  const html = draw(page);
  expect(headings(html, 1)).toEqual(['Fade Room']);
  expect(words(html)).toContain('|Fade|');
  expect(words(html)).toContain('|$20|');
  expect(words(html)).not.toMatch(/\$10|Opening hours|Insta/);
  expect([...html.matchAll(/<img/g)]).toHaveLength(1);
});

test('the same page comes out every time, with names an owner knows in Layers', () => {
  expect(buildPage(FADE_ROOM)).toEqual(buildPage(FADE_ROOM));
  const named = Object.values(buildPage(FADE_ROOM)).map(({ custom }) => custom.displayName);
  expect(named).toEqual(expect.arrayContaining(['Top', 'Prices', 'Skin fade', 'Photos', 'About', 'Opening hours', 'Contact', 'Page end']));
});

test('every trade starts in a look that exists', () => {
  expect(TRADES.map(({ look }) => look).filter((look) => !LOOKS[look])).toEqual([]);
  expect(new Set(TRADES.map(({ look }) => look)).size).toBe(looks.length);
  expect(buildPage({ name: 'Iron Yard', trade: 'trainer' })).toEqual(buildPage({ name: 'Iron Yard', trade: 'trainer', look: TRADES.find(({ id }) => id === 'trainer').look }));
});

test('a long name is set small enough to fit', () => {
  const size = (name, look) => parseFloat(buildPage({ name, look })[Object.keys(buildPage({ name, look })).find((id) => buildPage({ name, look })[id].props.heading === 1)].props.fontSize);
  for (const look of looks) {
    expect(size('Bartholomew & Featherstonehaugh Gentlemen’s Barbers', look)).toBeLessThan(size('Fade Room', look) + 1);
    expect(size('Featherstonehaughs', look)).toBeLessThanOrEqual(110);
    expect(size('Bartholomew & Featherstonehaugh Gentlemen’s Barbers', look)).toBeGreaterThanOrEqual(40);
  }
});

test('blocks side by side take the share of the row they were given', () => {
  const html = draw(buildPage({ ...FADE_ROOM, look: 'studio' }));
  // A text block sets its share in three parts, which win over the short way of writing it.
  expect(html).toMatch(/<h2[^>]*flex-grow:1;flex-shrink:1;flex-basis:240px[^>]*>(<[^>]*>)*Prices/);
  // A picture has no share of its own, so the box around it has.
  const page = buildPage({ ...FADE_ROOM, look: 'sign' });
  const photo = Object.values(page).find(({ type }) => type.resolvedName === 'Image');
  expect(photo.props.width).toBe('100%');
  expect(page[photo.parent].props.flex).toBe('1 1 460px');
});

test('a name on a network becomes a link to it, and what cannot be opened is left out', () => {
  const html = draw(buildPage({ name: 'Fade Room', bookingLink: 'booksy', links: [{ label: 'Instagram', to: '@faderoom' }, { label: 'Shop', to: 'my shop' }] }));
  expect(linksIn(html)).toContainEqual(['https://www.instagram.com/faderoom', 'Instagram']);
  expect(words(html)).not.toMatch(/\|Shop\|/);
  expect(words(html)).not.toMatch(/Book now/);
  expect(words(html)).toMatch(/Get in touch/);
});

describe.each(looks)('with a business on Boox, in the look "%s"', (look) => {
  const page = buildPage({ ...FADE_ROOM, look, boox: 'faderoom', bookingLink: 'https://booksy.example/old' });
  const nodes = Object.entries(page);
  const [id, booking] = nodes.find(([, node]) => node.type.resolvedName === 'Booking');
  const upwards = (from) => (from ? [page[from], ...upwards(page[from].parent)] : []);

  test('the prices are the live ones, not a copy of them', () => {
    expect(booking.props.business).toBe('faderoom');
    expect(JSON.stringify(page)).not.toContain('Skin fade');
    expect(upwards(id).some(({ props }) => props.id === 'prices')).toBe(true);
    expect(nodes.filter(([, node]) => node.type.resolvedName === 'Booking')).toHaveLength(1);
  });
  test('every way to book goes to Boox', () => {
    const links = linksIn(draw(page));
    const book = links.filter(([, said]) => said === 'Book now');
    expect(book.length).toBeGreaterThan(0);
    expect(book.every(([to]) => /\/faderoom\/Booking$/.test(to))).toBe(true);
    expect(JSON.stringify(page)).not.toContain('booksy.example');
  });
  test('its words and button can be told from what is behind them, whatever color is picked', () => {
    for (const color of ['', '#ffffff', '#000000', '#ffd400', '#0a7d4f', '#808080']) {
      const painted = buildPage({ ...FADE_ROOM, look, boox: 'faderoom', color });
      const [at, { props }] = Object.entries(painted).find(([, node]) => node.type.resolvedName === 'Booking');
      const line = (from) => (from ? [painted[from], ...line(painted[from].parent)] : []);
      const behind = line(at).map((node) => node.props.backgroundColor).find((one) => /^#/.test(one));
      expect(contrast(props.buttonColor, behind)).toBeGreaterThanOrEqual(3);
      for (const words of [props.color, props.priceColor, props.detailColor]) expect(contrast(words, behind)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

// Whatever somebody adds to a part takes its font and color from the box they put it in.
test.each(looks)('something added anywhere on a page in the look "%s" matches the words around it', (look) => {
  const page = buildPage({ ...FADE_ROOM, look, boox: 'faderoom' });
  const line = (from) => (from ? [page[from], ...line(page[from].parent)] : []);
  const wrong = Object.keys(page).filter((id) => page[id].isCanvas && page[id].type.resolvedName !== 'FormInputDropArea').filter((id) => {
    const up = line(id).map(({ props }) => props);
    const said = (name) => up.map((props) => props[name] ?? (name === 'color' ? '#000000' : 'Arial')).find((value) => value !== 'inherit');
    const behind = up.map(({ backgroundColor }) => backgroundColor).find((color) => /^#/.test(color));
    return !/Figtree/.test(said('fontFamily')) || contrast(said('color'), behind) < 4.5;
  });
  expect(wrong.map((id) => page[id].custom?.displayName || page[id].displayName)).toEqual([]);
});
