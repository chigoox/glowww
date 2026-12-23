// The AI writer for a page. It comes with paid plans, costs money each time it
// runs, and what it says goes on somebody's public website.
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
const { POST } = require('@/app/api/ai/page-words/route');

const facts = { name: 'Fade Room', trade: 'barber', address: '12 High Street', services: [{ name: 'Skin fade', price: '35' }], about: 'me and my brother, walk ins ok' };
const write = async (as, body = facts) => {
  const response = await POST(call('/api/ai/page-words', { method: 'POST', as, body }));
  return { status: response.status, ...(await response.json()) };
};
const says = (message, finish_reason = 'stop') => () => ({ choices: [{ message, finish_reason }] });
const words = (answer) => says({ content: JSON.stringify(answer) });

beforeEach(() => {
  mockAsked.length = 0;
  mockAnswer = words({ intro: ' Two brothers cutting hair on High Street. ', about: 'We are two brothers.\n\nWalk-ins are welcome.' });
  process.env.OPENAI_API_KEY = 'k';
  state.adminDb = createFakeFirestore({ 'users/ann': { tier: 'pro' }, 'users/bob': { tier: 'free' }, 'users/root': { tier: 'admin' } });
  state.adminAuth = createFakeAuth({});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('writes for people on a paid plan, from what they said', async () => {
  expect(await write('ann')).toEqual({ status: 200, ok: true, intro: 'Two brothers cutting hair on High Street.', about: 'We are two brothers.\n\nWalk-ins are welcome.' });
  const told = JSON.parse(mockAsked[0].messages.find(({ role }) => role === 'user').content);
  expect(told).toEqual({ business: 'Fade Room', kind: 'Barber', address: '12 High Street', services: ['Skin fade'], notes: 'me and my brother, walk ins ok' });
});

test('is refused, and costs nothing, without a paid plan or without signing in', async () => {
  expect(await write('bob')).toMatchObject({ status: 403, code: 'PLAN_NEEDED' });
  expect((await write()).status).toBe(401);
  expect((await write('nobody')).status).toBe(403);
  expect(mockAsked).toHaveLength(0);
});

test('needs a name or some notes to go on', async () => {
  expect((await write('ann', { trade: 'barber' })).status).toBe(400);
  expect((await write('ann', { name: 7, about: {}, services: 'x' })).status).toBe(400);
  expect(mockAsked).toHaveLength(0);
});

test('sends only a sensible amount', async () => {
  await write('ann', { ...facts, about: 'a'.repeat(50000), services: Array.from({ length: 500 }, () => ({ name: 'b'.repeat(5000) })) });
  expect(JSON.stringify(mockAsked[0].messages).length).toBeLessThan(12000);
});

test('stops somebody running it over and over', async () => {
  for (let i = 0; i < 20; i += 1) expect((await write('ann')).status).toBe(200);
  expect((await write('ann')).status).toBe(429);
  expect(mockAsked).toHaveLength(20);
});

test('says it is unavailable, and changes nothing, when there is no usable answer', async () => {
  const unusable = [
    says({ content: null, refusal: 'I cannot help with that' }), says({ content: '{"intro":"Two bro' }, 'length'), says({ content: 'Sure!' }),
    words({ intro: '', about: '' }), () => ({ choices: [] }), () => { throw new Error('secret detail from OpenAI'); }
  ];
  for (const answer of unusable) {
    mockAnswer = answer;
    const { status, error, intro } = await write('ann');
    expect([status, intro]).toEqual([502, undefined]);
    expect(error).toMatch(/try again/i);
    expect(error).not.toMatch(/secret/);
  }
});

test('says so when the platform has no AI key', async () => {
  delete process.env.OPENAI_API_KEY;
  expect(await write('ann')).toMatchObject({ status: 503 });
  expect(mockAsked).toHaveLength(0);
});
