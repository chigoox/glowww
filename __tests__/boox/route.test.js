// How the editor finds a business on Boox.
jest.mock('@/lib/firebaseAdmin', () => {
  const state = { adminDb: null, adminAuth: null };
  return { __esModule: true, get adminDb() { return state.adminDb; }, get adminAuth() { return state.adminAuth; }, state };
});

const { state: firebase } = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { createFakeBoox, FADE_HOUSE } = require('../support/fakeBoox');
const { call, createFakeAuth } = require('../support/http');
const { GET } = require('@/app/api/boox/route');

let boox;
let now = Date.now();
const later = (minutes) => { now += minutes * 60 * 1000; };
const ask = async (business, as = 'ann') => {
  const response = await GET(call(`/api/boox?business=${encodeURIComponent(business)}`, { as }));
  return [response.status, await response.json()];
};
beforeEach(() => {
  later(24 * 60); // so nothing is remembered from the last test
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  firebase.adminDb = createFakeFirestore({ 'users/ann': {} });
  firebase.adminAuth = createFakeAuth();
  boox = createFakeBoox(FADE_HOUSE);
  jest.spyOn(global, 'fetch').mockImplementation(boox.fetch);
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('finds a business by its name or its link, and says what it’s called there', async () => {
  for (const typed of ['fadehouse', 'https://booxlit.com/fadehouse/Booking']) {
    const [status, found] = await ask(typed);
    expect([status, found.business, found.shown.name, found.shown.services.length]).toEqual([200, 'fadehouse', 'Fade House', 3]);
  }
});

test('finds a business typed with a capital, as phones do', async () => {
  expect(await ask('Fadehouse')).toMatchObject([200, { business: 'fadehouse', shown: { name: 'Fade House', booking: expect.stringContaining('/fadehouse/Booking') } }]);
});

test('brings what the business says about itself, and how many photos it has', async () => {
  const [, { details }] = await ask('fadehouse');
  expect(details).toMatchObject({ name: 'Fade House', intro: 'Sharp cuts', phone: '555 0100', hours: [{ days: 'Mon', times: '9am to 5pm' }], photos: 2 });
});

test('says what to do when there’s no such business, or that isn’t a Boox link', async () => {
  expect(await ask('nobody')).toMatchObject([404, { error: 'There’s no business called “nobody” on Boox. Copy the link to your booking page and paste it here.' }]);
  expect(await ask('https://instagram.com/fadehouse')).toMatchObject([400, { error: 'That isn’t a Boox link. Copy the link to your booking page and paste it here.' }]);
  expect(await ask(' ')).toMatchObject([400, { error: 'Paste the link to your Boox booking page.' }]);
});

test('says when Boox is away', async () => {
  boox.down = true;
  expect(await ask('fadehouse')).toMatchObject([502, { code: 'BOOX_AWAY' }]);
});

test('is only for people who are signed in, and not for asking all day', async () => {
  expect((await ask('fadehouse', null))[0]).toBe(401);
  const answers = [];
  for (let i = 0; i < 61; i += 1) answers.push((await ask('fadehouse'))[0]);
  expect([answers[59], answers[60]]).toEqual([200, 429]);
});
