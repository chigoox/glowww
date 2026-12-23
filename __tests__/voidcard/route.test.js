// Reads somebody's VoidCard so a page can start from it.
jest.mock('@/lib/firebaseAdmin', () => {
  const state = { adminDb: null, adminAuth: null };
  return { __esModule: true, get adminDb() { return state.adminDb; }, get adminAuth() { return state.adminAuth; }, state };
});

const { state: firebase } = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { createFakeCard, TONY, CDN, BOOKING } = require('../support/fakeCard');
const { call, createFakeAuth } = require('../support/http');
const { GET } = require('@/app/api/voidcard/route');
const { GET: PHOTO } = require('@/app/api/voidcard/photo/route');

const LINK = 'https://vcard.ed5enterprise.com/u/tony';
let card;
let now = Date.now();
const use = (cards) => { card = createFakeCard(cards); global.fetch.mockImplementation(card.fetch); };
const ask = async (typed = LINK, as = 'ann') => {
  const response = await GET(call(`/api/voidcard?card=${encodeURIComponent(typed)}`, { as }));
  return { status: response.status, ...(await response.json()) };
};
beforeEach(() => {
  now += 24 * 60 * 60 * 1000; // so nothing is remembered from the test before
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  firebase.adminDb = createFakeFirestore({ 'users/ann': {} });
  firebase.adminAuth = createFakeAuth();
  jest.spyOn(global, 'fetch');
  jest.spyOn(console, 'error').mockImplementation(() => {});
  use();
});
afterEach(() => jest.restoreAllMocks());

test('gives everything the card says that a website can use', async () => {
  expect(await ask()).toEqual({
    status: 200, ok: true, card: 'tony', boox: 'fadehouse',
    details: {
      name: 'Fade, Sweat & House', intro: 'Barber in Newark. Walk-ins welcome.',
      phone: '+1 973 555 0142', email: 'tony@example.com', address: '12 High St, Newark, NJ 07102', bookingLink: '',
      links: [{ label: 'Instagram', to: 'https://instagram.com/fadehouse' }, { label: 'TikTok', to: 'https://tiktok.com/@fadehouse' }],
      photos: 2
    }
  });
});

const changed = (part, from, to) => ({ tony: { ...TONY, [part]: TONY[part].replace(from, to) } });

test('a card with no business on it goes by the person’s name', async () => {
  use(changed('contact', /ORG:.*\r\n/, ''));
  expect((await ask()).details.name).toBe('Tony Reyes');
});

test('a card nobody has named leaves the name alone', async () => {
  use({ tony: { ...TONY, about: { ...TONY.about, display_name: null }, contact: 'BEGIN:VCARD\r\nFN:@tony\r\nEND:VCARD\r\n' } });
  expect((await ask()).details).toMatchObject({ name: '', phone: '', email: '', address: '' });
});

test.each([
  ['<a href="https://boox.ed5enterprise.com/fadehouse/Booking" data-section-type="booking">Book now</a>', 'fadehouse', ''],
  ['<a href="https://cal.com/tony" target="_blank">Schedule</a>', '', 'https://cal.com/tony'],
  ['<a href="https://booksy.com/en-us/1_fade-house" data-vc-link="true">Book me</a>', '', 'https://booksy.com/en-us/1_fade-house'],
  ['<a href="https://notbooksy.com/x">Hello</a>', '', ''],
  ['', '', '']
])('knows where %s takes bookings', async (section, boox, bookingLink) => {
  use(changed('page', BOOKING, section));
  const found = await ask();
  expect([found.boox, found.details.bookingLink]).toEqual([boox, bookingLink]);
});

test('its contact details still arrive when the rest of the card can’t be read, and the other way round', async () => {
  card.broken = ['page'];
  expect((await ask()).details).toMatchObject({ phone: '+1 973 555 0142', links: [], photos: 1 });
  now += 120_000;
  card.broken = ['vcard.vcf'];
  expect((await ask()).details).toMatchObject({ name: 'Tony Reyes', phone: '', photos: 2 });
});

test.each([
  [404, 404, 'There’s no VoidCard at that link'],
  [401, 409, 'locked with a password'],
  [403, 409, 'Block everything'],
  [500, 502, 'VoidCard isn’t answering']
])('says what to do when VoidCard answers %i', async (answer, status, words) => {
  card.status = answer;
  const said = await ask();
  expect(said).toMatchObject({ status, error: expect.stringContaining(words) });
  expect(card.asked).toEqual([`${LINK}/data.json`]);
});

test('says so when VoidCard can’t be reached', async () => {
  card.down = true;
  expect(await ask()).toMatchObject({ status: 502, error: expect.stringContaining('VoidCard isn’t answering') });
});

test.each(['', 'https://evil.example/u/tony', 'tony'])('won’t go anywhere else: “%s”', async (typed) => {
  expect((await ask(typed)).status).toBe(400);
  expect(card.asked).toEqual([]);
});

test('only signed-in people can use it', async () => {
  expect((await ask(LINK, null)).status).toBe(401);
  expect((await PHOTO(call('/api/voidcard/photo?card=tony&photo=0', { as: null }))).status).toBe(401);
});

const photo = (at, name = 'tony') => PHOTO(call(`/api/voidcard/photo?card=${name}&photo=${at}`, { as: 'ann' }));
const picture = () => new Response('a picture', { headers: { 'Content-Type': 'image/jpeg' } });

test('hands over its big photos, cover first', async () => {
  Object.assign(card.pictures, { [`${CDN}cover.jpg`]: picture, [`${CDN}one.jpg`]: picture });
  const first = await photo(0);
  expect([first.status, await first.text()]).toEqual([200, 'a picture']);
  expect((await photo(1)).status).toBe(200);
  expect((await photo(2)).status).toBe(404);
  expect(card.asked.filter((address) => address.startsWith(CDN))).toEqual([`${CDN}cover.jpg`, `${CDN}one.jpg`]);
});

test('hands over the picture of the person only when there’s nothing else', async () => {
  use({ tony: { ...TONY, page: `<body>${BOOKING}</body>` } });
  card.pictures[`${CDN}me.jpg`] = picture;
  expect((await ask()).details.photos).toBe(1);
  expect((await photo(0)).status).toBe(200);
});

test.each(['http://abcd.supabase.co/storage/v1/object/public/x.jpg', 'https://abcd.supabase.co/rest/v1/rpc/x', 'https://evil.example/me.jpg', 'https://169.254.169.254/latest', 'not an address'])('never opens %s', async (address) => {
  use({ tony: { ...TONY, page: '', about: { ...TONY.about, avatar_url: address } } });
  expect((await ask()).details.photos).toBe(0);
  expect((await photo(0)).status).toBe(404);
  expect(card.asked).not.toContain(address);
});
