// The AI that reads a change typed in plain words. It comes with paid plans, costs money each time
// it runs, and what it answers changes somebody's website.
jest.mock('@/lib/firebaseAdmin', () => {
  const state = { adminDb: null, adminAuth: null };
  return { __esModule: true, get adminDb() { return state.adminDb; }, get db() { return state.adminDb; }, get adminAuth() { return state.adminAuth; }, state };
});
const mockAsked = [];
let mockAnswer;
jest.mock('openai', () => ({
  OpenAI: class { chat = { completions: { create: async (request) => { mockAsked.push(request); return mockAnswer(); } } }; }
}));

const { state } = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const { POST } = require('@/app/api/ai/page-changes/route');

const { buildPage } = require('@/lib/pageBuilder');
const { applyChanges, partsOf } = require('@/lib/pageChanges');
const { aboutPage } = require('@/lib/pageRequest');

const page = buildPage({ name: 'Fade Room', trade: 'barber', look: 'studio', intro: 'Sharp cuts.', about: 'Open since 2019.', services: [{ name: 'Skin fade', price: '35' }], hours: [], links: [], photos: [] });
const about = partsOf(page).find(({ name }) => name === 'About').id;
const [intro] = Object.entries(page).find(([, { props }]) => props.text === 'Sharp cuts.');
const asked = { said: 'say it funnier', page: aboutPage(page) };

const ask = async (as, body = asked) => {
  const response = await POST(call('/api/ai/page-changes', { method: 'POST', as, body }));
  return { status: response.status, ...(await response.json()) };
};
const says = (message, finish_reason = 'stop') => () => ({ choices: [{ message, finish_reason }] });
const answer = (changes, unable = '') => says({ content: JSON.stringify({ changes: changes.map((change) => ({ do: 'words', part: '', of: '', block: '', to: '', only: '', ...change })), unable }) });

beforeEach(() => {
  mockAsked.length = 0;
  mockAnswer = answer([{ do: 'words', block: intro, to: ' Cuts so sharp we need a permit. ' }]);
  process.env.OPENAI_API_KEY = 'k';
  state.adminDb = createFakeFirestore({ 'users/ann': { tier: 'pro' }, 'users/bob': { tier: 'free' } });
  state.adminAuth = createFakeAuth({});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('works out the changes for people on a paid plan', async () => {
  const reply = await ask('ann');
  expect(reply).toEqual({ status: 200, ok: true, changes: [{ do: 'words', block: intro, to: 'Cuts so sharp we need a permit.' }], unable: '' });
  expect(applyChanges(page, reply.changes).page[intro].props.text).toBe('Cuts so sharp we need a permit.');
});

test('tells the AI what is on the page, and nothing about the account', async () => {
  await ask('ann', { ...asked, email: 'ann@example.com' });
  const told = JSON.parse(mockAsked[0].messages.find(({ role }) => role === 'user').content);
  expect(Object.keys(told).sort()).toEqual(['request', 'sections', 'words']);
  expect(told.request).toBe('say it funnier');
  expect(told.sections).toContainEqual({ id: about, name: 'About' });
  expect(told.words).toContainEqual(expect.objectContaining({ id: intro, words: 'Sharp cuts.' }));
});

test('leaves out settings that do not belong to a change', async () => {
  mockAnswer = answer([{ do: 'theme', to: 'dark', part: about }, { do: 'color', to: '#1D4ED8', only: 'buttons' }, { do: 'color', to: '#1d4ed8' }, { do: 'move', part: about, to: 'last' }, { do: 'remove', part: about, to: 'x' }], 'I can’t add a video.');
  expect(await ask('ann')).toMatchObject({
    changes: [{ do: 'theme', to: 'dark' }, { do: 'color', to: '#1D4ED8', only: 'buttons' }, { do: 'color', to: '#1d4ed8' }, { do: 'move', part: about, to: 'last' }, { do: 'remove', part: about }],
    unable: 'I can’t add a video.'
  });
});

test('is refused, and costs nothing, without a paid plan or without signing in', async () => {
  expect(await ask('bob')).toMatchObject({ status: 403, code: 'PLAN_NEEDED' });
  expect((await ask()).status).toBe(401);
  expect(mockAsked).toHaveLength(0);
});

test('needs something to do, and a page to do it to', async () => {
  for (const body of [{}, { said: '  ', page: asked.page }, { said: 'darker' }, { said: 'darker', page: { parts: 'x', words: 7 } }]) expect((await ask('ann', body)).status).toBe(400);
  expect(mockAsked).toHaveLength(0);
});

test('sends only a sensible amount', async () => {
  const many = (length, make) => Array.from({ length }, make);
  await ask('ann', { said: 'a'.repeat(50000), page: { parts: many(900, (_, i) => ({ id: `p${i}`, name: 'b'.repeat(900) })), words: many(9000, (_, i) => ({ id: `w${i}`, part: 'p1', words: 'c'.repeat(9000) })) } });
  expect(JSON.stringify(mockAsked[0].messages).length).toBeLessThan(40000);
});

test('stops somebody running it over and over', async () => {
  for (let i = 0; i < 40; i += 1) expect((await ask('ann')).status).toBe(200);
  expect((await ask('ann')).status).toBe(429);
});

test('changes nothing when there is no usable answer', async () => {
  for (const bad of [says({ content: null, refusal: 'No' }), says({ content: '{"changes":[' }, 'length'), says({ content: 'Sure!' }), says({ content: '{"changes":"x"}' }), () => ({ choices: [] }), () => { throw new Error('secret detail from OpenAI'); }]) {
    mockAnswer = bad;
    const { status, error, changes } = await ask('ann');
    expect([status, changes]).toEqual([502, undefined]);
    expect(error).toMatch(/try again/i);
    expect(error).not.toMatch(/secret/);
  }
});

test('says so when it isn’t switched on', async () => {
  delete process.env.OPENAI_API_KEY;
  expect(await ask('ann')).toMatchObject({ status: 503, error: expect.stringMatching(/isn’t switched on/) });
});
