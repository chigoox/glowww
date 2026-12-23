jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/Firebase', () => ({ __esModule: true, AUTH: {}, STORAGE: {} }));

const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Details } = require('@/app/Components/editor/PageBuilder');
const { started } = require('@/lib/pageDetails');
const { LOOKS } = require('@/lib/pageLooks');

const free = { id: 'free', name: 'Free' };
const draw = (details, plan = free) => renderToStaticMarkup(React.createElement(Details, { details: { ...started('Fade Room'), ...details }, change: () => {}, plan, onPart: () => {} }));
const full = {
  trade: 'barber', services: [{ name: 'Haircut', price: '30' }], hours: [{ days: 'Mon to Fri', times: '9 to 6' }],
  links: [{ label: 'Instagram', to: '@faderoom' }], photos: ['https://pictures.example/1.jpg', 'https://pictures.example/2.jpg']
};

test('every box and button says what it is for', () => {
  const html = draw(full);
  const labelled = new Set([...html.matchAll(/<label[^>]* for="([^"]+)"/g)].map(([, id]) => id));
  const boxes = [...html.matchAll(/<(input|textarea)[^>]*>/g)].map(([tag]) => tag).filter((tag) => !/type="(file|hidden)"/.test(tag));
  expect(boxes.length).toBeGreaterThan(15);
  const unnamed = boxes.filter((tag) => !/aria-label="[^"]+"/.test(tag) && !labelled.has(tag.match(/ id="([^"]+)"/)?.[1]));
  // Radio buttons sit inside their label.
  expect(unnamed.filter((tag) => !/type="radio"/.test(tag))).toEqual([]);
  const quiet = [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].filter(([, attributes, inside]) => !/aria-label="[^"]+"/.test(attributes) && !inside.replace(/<[^>]+>/g, '').trim());
  expect(quiet.map(([tag]) => tag)).toEqual([]);
});

test('each look is shown in its own lettering, with the name of the business', () => {
  const html = draw({});
  expect(html.match(/Fade Room/g).length).toBeGreaterThanOrEqual(Object.keys(LOOKS).length);
  for (const { label, title } of Object.values(LOOKS)) {
    expect(html).toContain(label);
    expect(html).toContain(title.fontFamily.split(',')[0].replace(/["']/g, ''));
  }
});

test('the work somebody does picks a look for them until they pick one', () => {
  const picked = (html) => html.match(/<input[^>]*checked=""[^>]*name="look"[^>]*>|<input[^>]*name="look"[^>]*checked=""[^>]*>/)?.[0].match(/value="([^"]+)"/)[1];
  expect(picked(draw({ trade: 'tattoo' }))).toBe('ink');
  expect(picked(draw({ trade: 'tattoo', look: 'clean' }))).toBe('clean');
});

test('offers the usual services of that work, without prices', () => {
  const html = draw(full);
  expect(html).toContain('Skin fade');
  expect(html).toContain('Beard trim');
  expect(draw({})).not.toContain('Skin fade');
});

test('a link that goes nowhere says how to fix it', () => {
  expect(draw({ bookingLink: 'booksy' })).toContain('Type a web address');
  expect(draw({ bookingLink: 'booksy.com/fade-room' })).not.toContain('Type a web address');
});

test('says which plans have the AI writer before anyone presses it', () => {
  expect(draw({})).toContain('Pro and Business');
  expect(draw({}, { id: 'pro', name: 'Pro' })).not.toContain('Pro and Business');
});

test('on a phone the preview starts at phone width', () => {
  const PagePreview = require('@/app/Components/editor/PagePreview').default;
  const picked = (startOn) => renderToStaticMarkup(<PagePreview page={{}} siteName="Fade Room" startOn={startOn} />).match(/item-selected[\s\S]*?title="(\w+)"/)[1];
  expect(picked('phone')).toBe('Phone');
  expect(picked('computer')).toBe('Computer');
});

test('starts by offering to fill the page in from a link', () => {
  const html = draw({});
  expect(html).toContain('for="page-start"');
  expect(html).toContain('Fill in my page');
  expect(html.indexOf('page-start')).toBeLessThan(html.indexOf('page-name'));
});

test('the button that saves a VoidCard’s contact can be taken off', () => {
  expect(draw({ card: 'tony' })).toContain('Remove the “Save my contact” button');
  expect(draw({})).not.toContain('Save my contact');
});

test('once connected, prices and booking are left to Boox', () => {
  const html = draw({ boox: 'fadehouse', services: [{ name: 'Skin fade', price: '$45' }] });
  expect(html).toContain('fadehouse');
  expect(html).toContain('Disconnect');
  for (const gone of ['page-bookingLink', 'Add a service', 'Price of service 1', 'page-start"']) expect(html).not.toContain(gone);
});
