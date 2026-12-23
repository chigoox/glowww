import { readRequest, workOut } from '@/lib/changeWords';
import { buildPage } from '@/lib/pageBuilder';
import { partsOf } from '@/lib/pageChanges';

const page = buildPage({
  name: 'Fade Room', trade: 'barber', look: 'studio', boox: 'fadehouse', about: 'Open since 2019.', email: 'hello@faderoom.example', address: '12 Mill Road',
  services: [], hours: [{ days: 'Mon', times: '9 to 5' }], links: [], photos: ['https://example.com/1.jpg', 'https://example.com/2.jpg', 'https://example.com/3.jpg']
});
const id = Object.fromEntries(partsOf(page).map((part) => [part.name, part.id]));
const [MENU, TOP, SERVICES, ABOUT, PHOTOS, HOURS, CONTACT, END] = ['Menu', 'Top', 'Services', 'About', 'Photos', 'Hours and address', 'Contact', 'Page end'].map((name) => id[name]);
const DARK = { do: 'theme', to: 'dark' };
const LIGHT = { do: 'theme', to: 'light' };
const move = (part, to, of) => ({ do: 'move', part, to, ...(of && { of }) });
const remove = (part) => ({ do: 'remove', part });

test('the page has the sections these tests speak of', () => {
  expect([MENU, TOP, SERVICES, ABOUT, PHOTOS, HOURS, CONTACT, END].every(Boolean)).toBe(true);
});

test.each([
  ['make it darker, put booking first', [DARK, move(SERVICES, 'first')]],
  ['Make it dark.', [DARK]],
  ['please can you make the whole page a bit darker', [DARK]],
  ['dark mode', [DARK]],
  ['make the background black', [DARK]],
  ['it’s too dark', [LIGHT]],
  ['less bright', [DARK]],
  ['Lighter!', [LIGHT]],
  ['white background', [LIGHT]],
  ['make the buttons blue', [{ do: 'color', to: '#1d4ed8', only: 'buttons' }]],
  ['turn the buttons #0F6B5C', [{ do: 'color', to: '#0f6b5c', only: 'buttons' }]],
  ['black buttons', [{ do: 'color', to: '#000000', only: 'buttons' }]],
  ['use green', [{ do: 'color', to: '#1f7a4d' }]],
  ['change the colour to purple', [{ do: 'color', to: '#6b3fa0' }]],
  ['put the photos at the top', [move(PHOTOS, 'first')]],
  ['move contact to the bottom and remove the about section', [move(CONTACT, 'last'), remove(ABOUT)]],
  ['put the photos above the prices', [move(PHOTOS, 'above', SERVICES)]],
  ['after the photos put the contact form', [move(CONTACT, 'below', PHOTOS)]],
  ['move the gallery up', [move(PHOTOS, 'up')]],
  ['move about down then make it light', [move(ABOUT, 'down'), LIGHT]],
  ['remove the photos and the about section', [remove(PHOTOS), remove(ABOUT)]],
  ['delete photos, about', [remove(PHOTOS), remove(ABOUT)]],
  ['get rid of the opening hours', [remove(HOURS)]],
  ['move hours and address above contact', [move(HOURS, 'above', CONTACT)]],
  ['take out the footer', [remove(END)]]
])('understands “%s”', (said, changes) => {
  expect(readRequest(said, page)).toEqual({ changes, unclear: [] });
});

test('darker and lighter shades of a color', () => {
  const [{ to: plain }] = readRequest('blue buttons', page).changes;
  const [{ to: dark, only }] = readRequest('dark blue buttons', page).changes;
  const [{ to: light }] = readRequest('light blue buttons', page).changes;
  expect(only).toBe('buttons');
  expect(new Set([plain, dark, light]).size).toBe(3);
  expect([plain, dark, light].every((color) => /^#[\da-f]{6}$/.test(color))).toBe(true);
});

// Better to say so than to do something nobody asked for.
test.each([
  ['don’t move the photos'], ['remove the contact button'], ['make the title bigger'], ['add a reviews section'], ['make the text blue'], ['make it blue and gold'],
  ['make the services section dark'], ['photos'], ['remove'], ['move the photos'], ['remove everything except the photos'], ['write a funnier intro'], ['make it dark but keep the photos light']
])('does not guess at “%s”', (said) => {
  expect(readRequest(said, page)).toEqual({ changes: [], unclear: [said] });
});

test('does the part it understands and hands back the rest', () => {
  expect(readRequest('make it darker, add a reviews section', page)).toEqual({ changes: [DARK], unclear: ['add a reviews section'] });
});

test('a section that is not on the page', () => {
  const small = buildPage({ name: 'Fade Room', trade: 'barber', look: 'clean', services: [{ name: 'Cut', price: '20' }], hours: [], links: [], photos: [], email: 'a@example.com' });
  expect(readRequest('remove the photos', small)).toEqual({ changes: [], unclear: ['remove the photos'] });
  expect(readRequest('put booking last', small).changes).toHaveLength(1);
});

test('a section the owner named', () => {
  const named = { ...page, [ABOUT]: { ...page[ABOUT], custom: { displayName: 'Team' } } };
  expect(readRequest('put the team first', named).changes).toEqual([move(ABOUT, 'first')]);
});

test('nothing typed', () => {
  expect(readRequest('  ', page)).toEqual({ changes: [], unclear: [] });
});

describe('working out a request', () => {
  test('asks nobody when every phrase is clear', async () => {
    const ask = jest.fn();
    expect(await workOut('make it darker', page, ask)).toEqual({ changes: [DARK], notes: [] });
    expect(ask).not.toHaveBeenCalled();
  });

  test('sends only what it could not read, and does both in one go', async () => {
    let sent;
    const words = { do: 'words', block: 'x', to: 'Ha' };
    const found = await workOut('make it darker, make the about funnier', page, async (request) => { sent = request; return { changes: [words], unable: 'Videos can’t be added this way.' }; });
    expect(sent.said).toBe('make the about funnier');
    expect(sent.page.parts).toContainEqual({ id: ABOUT, name: 'About' });
    expect(found).toEqual({ changes: [DARK, words], notes: ['Videos can’t be added this way.', 'AI wrote the new words. Check that they’re all true.'] });
  });

  test('still does the clear part when the AI fails', async () => {
    const found = await workOut('make it darker, sing', page, async () => { throw new Error('The AI helper isn’t switched on yet.'); });
    expect(found).toEqual({ changes: [DARK], notes: ['“sing” wasn’t clear. The AI helper isn’t switched on yet.'], left: 'sing' });
  });

  test('says so when the AI finds nothing to change', async () => {
    expect((await workOut('sing', page, async () => ({ changes: [], unable: '' }))).notes).toEqual(['“sing” wasn’t clear. Try saying it another way.']);
  });

  test.each(['add a video', 'add a reviews section', 'insert a new photo', 'Please add a map'])('says where new blocks come from, without selling a plan: %s', async (said) => {
    const ask = jest.fn();
    const told = { changes: [], notes: ['Typing can’t add new blocks yet. Pick one from the bar at the bottom.'] };
    expect(await workOut(said, page, null)).toEqual(told);
    expect(await workOut(said, page, ask)).toEqual(told);
    expect(ask).not.toHaveBeenCalled();
  });

  test('does the rest of a request that also adds a block', async () => {
    const found = await workOut('make it darker, add a video, sing', page, null);
    expect(found.changes).toEqual([DARK]);
    expect(found.notes).toEqual(['Typing can’t add new blocks yet. Pick one from the bar at the bottom.', '“sing” wasn’t clear. The AI helper in Pro and Business understands more.']);
    expect(found.left).toBe('sing');
  });

  test('still asks the AI to add words', async () => {
    const ask = jest.fn(async () => ({ changes: [], unable: 'No.' }));
    await workOut('add that we are closed on Mondays to the intro', page, ask);
    expect(ask.mock.calls[0][0].said).toBe('add that we are closed on Mondays to the intro');
  });

  test('points to the plans when the AI is not part of this one', async () => {
    expect(await workOut('sing', page, null)).toEqual({ changes: [], notes: ['“sing” wasn’t clear. The AI helper in Pro and Business understands more.'], left: 'sing', plans: true });
  });
});
