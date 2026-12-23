// Brings a business's own photos over from Boox, for a page being built.
jest.mock('@/lib/firebaseAdmin', () => {
  const state = { adminDb: null, adminAuth: null };
  return { __esModule: true, get adminDb() { return state.adminDb; }, get adminAuth() { return state.adminAuth; }, state };
});

const { state: firebase } = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { createFakeBoox, FADE_HOUSE, PHOTOS } = require('../support/fakeBoox');
const { call, createFakeAuth } = require('../support/http');
const { GET } = require('@/app/api/boox/photo/route');

let boox;
let now = Date.now();
const picture = (type = 'image/jpeg', bytes = 'a picture') => () => new Response(bytes, { headers: { 'Content-Type': type } });
const ask = (query, as = 'ann') => GET(call(`/api/boox/photo?${query}`, { as }));
beforeEach(() => {
  now += 24 * 60 * 60 * 1000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  firebase.adminDb = createFakeFirestore({ 'users/ann': {} });
  firebase.adminAuth = createFakeAuth();
  boox = createFakeBoox(FADE_HOUSE);
  boox.pictures[`${PHOTOS}two.jpg`] = picture();
  jest.spyOn(global, 'fetch').mockImplementation(boox.fetch);
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('hands over the photo asked for', async () => {
  const response = await ask('business=fadehouse&photo=1');
  expect([response.status, response.headers.get('content-type'), await response.text()]).toEqual([200, 'image/jpeg', 'a picture']);
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
});

test('only signed-in people can use it', async () => {
  expect((await ask('business=fadehouse&photo=1', null)).status).toBe(401);
});

test.each(['business=fadehouse&photo=9', 'business=nobody&photo=0', 'business=fadehouse&photo=-1', 'business=fadehouse&photo=length', 'business=fadehouse', 'photo=0'])('there is no photo at %s', async (query) => {
  expect((await ask(query)).status).toBe(404);
});

test('a photo Boox has lost is said to be missing', async () => {
  expect((await ask('business=fadehouse&photo=0')).status).toBe(404);
});

test('passes on nothing but pictures', async () => {
  for (const type of ['text/html', 'image/svg+xml', 'application/octet-stream']) {
    boox.pictures[`${PHOTOS}two.jpg`] = picture(type, '<script>alert(1)</script>');
    expect((await ask('business=fadehouse&photo=1')).status).toBe(404);
  }
});

test('stops at a picture too big to be a photo', async () => {
  boox.pictures[`${PHOTOS}two.jpg`] = picture('image/png', new Uint8Array(21 * 1024 * 1024));
  expect((await ask('business=fadehouse&photo=1')).status).toBe(404);
});

test('isn’t sent on to another address by the one it was given', async () => {
  await ask('business=fadehouse&photo=1');
  expect(global.fetch).toHaveBeenLastCalledWith(`${PHOTOS}two.jpg`, expect.objectContaining({ redirect: 'error' }));
});

test('says when Boox isn’t answering', async () => {
  boox.down = true;
  expect((await ask('business=fadehouse&photo=1')).status).toBe(502);
});
