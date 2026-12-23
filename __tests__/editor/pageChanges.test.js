import { buildPage } from '@/lib/pageBuilder';
import { applyChanges, partsOf } from '@/lib/pageChanges';
import { LOOKS } from '@/lib/pageLooks';
import { channels, contrast } from '@/lib/readable';

const FACTS = {
  name: 'Fade Room', trade: 'barber', boox: 'fadehouse', intro: 'Sharp cuts.', about: 'Open since 2019.', phone: '555 010 0199', email: 'hello@faderoom.example', address: '12 Mill Road',
  services: [{ name: 'Skin fade', price: '45', minutes: '45' }], hours: [{ days: 'Mon', times: '9 to 5' }], links: [{ label: 'Instagram', to: '@faderoom' }],
  photos: ['https://example.com/1.jpg', 'https://example.com/2.jpg', 'https://example.com/3.jpg']
};
const looks = Object.keys(LOOKS);
const pageIn = (look, more) => buildPage({ ...FACTS, look, ...more });
const names = (page) => partsOf(page).map(({ name }) => name);
const idOf = (page, name) => partsOf(page).find((part) => part.name === name).id;
const bright = (color) => contrast(color, '#000000') > contrast(color, '#ffffff');
const solid = (color) => channels(color || '')?.length === 3;

// What is behind a block, worked out from the page alone.
const behind = (page, id) => {
  for (let at = id; at; at = page[at].parent) {
    const { backgroundColor, background } = page[at].props;
    const own = [backgroundColor, background].find(solid);
    if (own) return own;
  }
  return '#ffffff';
};
const words = (page) => Object.entries(page).filter(([, { type, props }]) => ['Text', 'Link', 'Button'].includes(type.resolvedName) && solid(props.color));
const hardToRead = (page) => words(page).filter(([id, { props }]) => contrast(props.color, behind(page, id)) < 3).map(([id]) => id);
const buttonsOf = (page) => Object.values(page).filter(({ type, props }) => type.resolvedName === 'Button' && solid(props.backgroundColor));

describe.each(looks)('the %s look', (look) => {
  test('can be made dark, and still be read', () => {
    const before = pageIn(look);
    const { page, done, missed } = applyChanges(before, [{ do: 'theme', to: 'dark' }]);
    expect([done, missed]).toEqual(look === 'ink' ? [[], ['The page is already dark.']] : [['Made the page darker.'], []]);
    for (const { id, name } of partsOf(page)) expect([name, bright(behind(page, id))]).toEqual([name, false]);
    expect(hardToRead(page)).toEqual([]);
  });

  test('can be made light, and still be read', () => {
    const { page } = applyChanges(applyChanges(pageIn(look), [{ do: 'theme', to: 'dark' }]).page, [{ do: 'theme', to: 'light' }]);
    expect(bright(page.ROOT.props.background || page.ROOT.props.backgroundColor)).toBe(true);
    expect(hardToRead(page)).toEqual([]);
  });

  test('can have its buttons in another color', () => {
    const { page, done } = applyChanges(pageIn(look), [{ do: 'color', to: '#1d4ed8', only: 'buttons' }]);
    expect(done).toEqual(['Changed the color of the buttons.']);
    expect(buttonsOf(page).length).toBeGreaterThan(0);
    expect(buttonsOf(page).every(({ props }) => props.backgroundColor === '#1d4ed8' && props.color === '#ffffff')).toBe(true);
    expect(Object.values(page).find(({ type }) => type.resolvedName === 'NavBar').props.ctaButton.color).toBe('#1d4ed8');
    expect(Object.values(page).find(({ type }) => type.resolvedName === 'Booking').props.buttonColor).toBe('#1d4ed8');
    expect(Object.values(page).find(({ type }) => type.resolvedName === 'Form').props.submitButtonColor).toBe('#1d4ed8');
  });

  test('can be another color all over, and still be read', () => {
    const { page } = applyChanges(pageIn(look), [{ do: 'color', to: '#1f7a4d' }]);
    expect(buttonsOf(page).every(({ props }) => props.backgroundColor === '#1f7a4d')).toBe(true);
    expect(hardToRead(page)).toEqual([]);
  });
});

const every = looks.flatMap((look) => LOOKS[look].colors.map((color) => [look, color]));
test.each(every)('the %s look in %s can still be read after any change', (look, color) => {
  const before = pageIn(look, { color });
  const start = hardToRead(before);
  for (const change of [{ do: 'theme', to: 'dark' }, { do: 'theme', to: 'light' }, ...['#ffd21f', '#1d4ed8', '#c8102e', '#ffffff', '#000000'].flatMap((to) => [{ do: 'color', to }, { do: 'color', to, only: 'buttons' }])]) {
    expect([change, hardToRead(applyChanges(before, [change]).page).filter((id) => !start.includes(id))]).toEqual([change, []]);
  }
});

test('the page it was given is left as it was', () => {
  const before = pageIn('studio');
  const copy = JSON.parse(JSON.stringify(before));
  applyChanges(before, [{ do: 'theme', to: 'dark' }, { do: 'color', to: '#1f7a4d' }, { do: 'remove', part: idOf(before, 'About') }, { do: 'move', part: idOf(before, 'Contact'), to: 'first' }]);
  expect(before).toEqual(copy);
});

test('a bright page keeps its color when it goes dark', () => {
  const before = pageIn('poster');
  const top = idOf(before, 'Top');
  const [was, { page }] = [behind(before, top), applyChanges(before, [{ do: 'theme', to: 'dark' }])];
  expect(channels(was)[0] - channels(was)[2]).toBeGreaterThan(90);
  expect(buttonsOf(page).some(({ props }) => props.backgroundColor === was)).toBe(true);
});

test('a dark page has no tint nobody chose, and its headings stay a clear shade of their color', () => {
  const before = pageIn('sign');
  const { page } = applyChanges(before, [{ do: 'theme', to: 'dark' }]);
  const contact = idOf(before, 'Contact');
  const [r, g, b] = channels(behind(page, contact));
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(5);
  const heading = Object.entries(before).find(([id, { type, props }]) => type.resolvedName === 'Text' && props.color === '#16305a' && behind(before, id) === behind(before, contact))[0];
  const color = page[heading].props.color;
  expect(contrast(color, behind(page, heading))).toBeGreaterThan(7);
  expect(channels(color)[2] - channels(color)[0]).toBeGreaterThan(40);
});

test('the box people type in stays light', () => {
  const { page } = applyChanges(pageIn('studio'), [{ do: 'theme', to: 'dark' }]);
  expect(Object.values(page).find(({ type }) => type.resolvedName === 'Form').props.backgroundColor).toBe('#ffffff');
});

test('says so when there is nothing to darken', () => {
  const dark = applyChanges(pageIn('studio'), [{ do: 'theme', to: 'dark' }]).page;
  const again = applyChanges(dark, [{ do: 'theme', to: 'dark' }]);
  expect(again).toEqual({ page: dark, done: [], missed: ['The page is already dark.'] });
});

test('words over a photo are left alone', () => {
  const page = { ROOT: { type: { resolvedName: 'Root' }, props: { background: '#ffffff' }, parent: null, nodes: ['a'], linkedNodes: {} },
    a: { type: { resolvedName: 'Box' }, props: { backgroundColor: '#ffffff', backgroundImage: 'https://example.com/a.jpg' }, parent: 'ROOT', nodes: ['b'], linkedNodes: {} },
    b: { type: { resolvedName: 'Text' }, props: { text: 'Hello #fff', color: '#ffffff' }, parent: 'a', nodes: [], linkedNodes: {} } };
  const { page: dark } = applyChanges(page, [{ do: 'theme', to: 'dark' }]);
  expect(dark.b.props).toEqual({ text: 'Hello #fff', color: '#ffffff' });
});

const order = (page, changes) => { const after = applyChanges(page, changes); return { names: names(after.page), done: after.done, missed: after.missed }; };

test('moves a section', () => {
  const page = pageIn('studio');
  expect(names(page)).toEqual(['Menu', 'Top', 'Photos', 'Services', 'About', 'Hours and address', 'Contact', 'Page end']);
  const move = (name, to, of) => order(page, [{ do: 'move', part: idOf(page, name), to, ...(of && { of: idOf(page, of) }) }]);
  expect(move('Services', 'first')).toMatchObject({ names: ['Menu', 'Top', 'Services', 'Photos', 'About', 'Hours and address', 'Contact', 'Page end'], done: ['Moved Services to just below Top.'] });
  expect(move('Photos', 'last')).toMatchObject({ names: ['Menu', 'Top', 'Services', 'About', 'Hours and address', 'Contact', 'Photos', 'Page end'], done: ['Moved Photos to just below Contact.'] });
  expect(move('About', 'up').names.slice(2, 5)).toEqual(['Photos', 'About', 'Services']);
  expect(move('Photos', 'down').names.slice(2, 5)).toEqual(['Services', 'Photos', 'About']);
  expect(move('Contact', 'above', 'Photos').names.slice(1, 4)).toEqual(['Top', 'Contact', 'Photos']);
  expect(move('Photos', 'below', 'About').names.slice(2, 5)).toEqual(['Services', 'About', 'Photos']);
  expect(move('Photos', 'first')).toMatchObject({ names: names(page), done: [], missed: ['Photos is already there.'] });
});

test('keeps the menu and the top of the page where they are', () => {
  const page = pageIn('studio');
  expect(order(page, [{ do: 'move', part: idOf(page, 'Menu'), to: 'last' }])).toMatchObject({ names: names(page), done: [], missed: ['Menu stays where it is.'] });
  expect(order(page, [{ do: 'move', part: idOf(page, 'Contact'), to: 'above', of: idOf(page, 'Top') }]).names.slice(0, 3)).toEqual(['Menu', 'Top', 'Contact']);
});

test('removes a section and everything in it', () => {
  const page = pageIn('studio');
  const { page: after, done } = applyChanges(page, [{ do: 'remove', part: idOf(page, 'Contact') }]);
  expect(done).toEqual(['Removed Contact.']);
  expect(names(after)).not.toContain('Contact');
  expect(Object.values(after).some(({ type }) => type.resolvedName === 'Form')).toBe(false);
  expect(Object.values(after).every(({ parent }) => !parent || after[parent])).toBe(true);
});

test('changes words, as words', () => {
  const page = pageIn('studio');
  const [[id]] = words(page);
  const { page: after, done } = applyChanges(page, [{ do: 'words', block: id, to: 'Cuts & <b>shaves</b>' }]);
  expect(done).toEqual(['Changed the words in 1 place.']);
  expect(after[id].props.text).toBe('Cuts & <b>shaves</b>');
  const withParagraph = { ROOT: { type: { resolvedName: 'Root' }, props: {}, parent: null, nodes: ['p'], linkedNodes: {} }, p: { type: { resolvedName: 'Paragraph' }, props: { content: '<p>Old</p>' }, parent: 'ROOT', nodes: [], linkedNodes: {} } };
  expect(applyChanges(withParagraph, [{ do: 'words', block: 'p', to: 'Cuts & <b>shaves</b>\n\nWalk in' }]).page.p.props.content).toBe('<p>Cuts &amp; &lt;b&gt;shaves&lt;/b&gt;</p><p>Walk in</p>');
});

test.each([
  [{ do: 'explode' }], [{ do: 'remove', part: 'nobody' }], [{ do: 'remove', part: 'ROOT' }], [{ do: 'color', to: 'url(x)' }], [{ do: 'theme', to: 'pink' }], [{ do: 'words', block: 'ROOT', to: 'x' }], [null]
])('ignores what makes no sense: %j', (change) => {
  const page = pageIn('studio');
  expect(applyChanges(page, [change])).toEqual({ page, done: [], missed: [] });
});
