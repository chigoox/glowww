jest.mock('@/lib/firebaseAdmin', () => {
  const state = { adminDb: null, adminAuth: null };
  return { __esModule: true, get adminDb() { return state.adminDb; }, get db() { return state.adminDb; }, get adminAuth() { return state.adminAuth; }, state };
});
const mockSent = [];
jest.mock('postmark', () => ({
  ServerClient: class { async sendEmail(email) { mockSent.push(email); return { MessageID: `pm-${mockSent.length}` }; } }
}));

Object.assign(process.env, {
  PLATFORM_BASE_URL: 'https://studio.test', POSTMARK_TOKEN_PLATFORM_TRANS: 'platform', POSTMARK_TOKEN_SITES_TRANS: 'sites',
  EMAIL_UNSUB_HMAC_SECRET: 'unsubscribe-secret', EMAIL_INTERNAL_API_KEY: 'internal-key', OPENAI_API_KEY: 'k'
});

const { Timestamp } = require('firebase-admin/firestore');
const { state } = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');

const route = (name) => require(`@/app/api/email/${name}/route`);
const get = (name, as, query = '') => route(name).GET(call(`/api/email/${name}?${query}`, { as }));
const send = (name, as, body, { method = 'POST', headers } = {}) =>
  route(name)[method](call(`/api/email/${name}`, { method, as, body, headers }));
const message = (as, id) => route('messages/[id]').GET(call(`/api/email/messages/${id}`, { as }), { params: Promise.resolve({ id }) });

const yesterday = () => Timestamp.fromMillis(Date.now() - 24 * 60 * 60 * 1000);
const today = () => new Date().toISOString().slice(0, 10);

// Bob has put a copy of Ann's site id in his own account.
const people = () => ({
  'users/ann': { tier: 'free' }, 'users/ann/sites/s1': { name: 'Ann Cuts' },
  'users/bob': { tier: 'free' }, 'users/bob/sites/s1': { name: 'Copy' },
  'users/root': { tier: 'admin' }
});
const annsEmail = () => ({
  'emailMessages/m1': {
    userId: 'ann', siteId: 's1', to: 'client@example.test', from: 'no-reply@studio.test', subject: 'Private offer', status: 'delivered',
    templateKey: 'order.shipped', category: 'transactional', data: { order: { id: 'o1', items: [] } }, createdAt: yesterday(), opensCount: 1, providerMessageId: 'pm-ann'
  },
  'emailDrafts/d1': { userId: 'ann', siteId: 's1', to: 'client@example.test', subject: 'Private draft', body: '<p>Hi</p>', mode: 'custom', createdAt: yesterday(), updatedAt: yesterday() },
  'emailSuppression/x1': { userId: 'ann', scope: 'site:ann/s1', email: 'client@example.test', reason: 'manual', createdAt: yesterday() },
  'emailABTests/t1': { userId: 'ann', siteId: 's1', testId: 't1', testName: 'Private test', status: 'active', variants: [], createdAt: yesterday() }
});

let db;
const start = (records) => { db = createFakeFirestore(records); state.adminDb = db; };

beforeEach(() => {
  mockSent.length = 0;
  start({ ...people(), ...annsEmail() });
  state.adminAuth = createFakeAuth({});
  delete process.env.POSTMARK_WEBHOOK_SECRET;
  delete process.env.INBOUND_WEBHOOK_SECRET;
  delete process.env.INBOUND_SECRET;
  for (const level of ['log', 'warn', 'error']) jest.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const withoutTimes = (text) => text.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, 'time');

it.each([
  'messages', 'messages/export', 'drafts', 'suppressions',
  'analytics/summary', 'analytics/deliverability', 'analytics/engagement', 'analytics/ab-tests'
])('%s shows a business its own emails, and nobody a copy of its site id', async (name) => {
  const ann = await get(name, 'ann', 'siteId=s1');
  const bob = await get(name, 'bob', 'siteId=s1');
  expect([ann.status, bob.status]).toEqual([200, 200]);
  const [annSees, bobSees] = [withoutTimes(await ann.text()), withoutTimes(await bob.text())];
  start(people());
  const nothing = withoutTimes(await (await get(name, 'bob', 'siteId=s1')).text());
  expect(bobSees).toBe(nothing);
  expect(annSees).not.toBe(nothing);
});

it('opens, sends and changes a record only for the account it belongs to', async () => {
  const before = JSON.stringify(['emailMessages/m1', 'emailDrafts/d1', 'emailSuppression/x1'].map((path) => db.read(path)));
  const tries = [
    await message('bob', 'm1'),
    await send('resend', 'bob', { messageId: 'm1' }),
    await send('drafts/send', 'bob', { id: 'd1' }),
    await send('drafts', 'bob', { id: 'd1', siteId: 's1', subject: 'Taken', body: 'x', mode: 'custom' }),
    await send('drafts', 'bob', { id: 'd1' }, { method: 'DELETE' }),
    await send('suppressions', 'bob', { id: 'x1' }, { method: 'DELETE' })
  ];
  expect(tries.map((r) => r.status)).toEqual(tries.map(() => 404));
  expect(mockSent).toEqual([]);
  expect(JSON.stringify(['emailMessages/m1', 'emailDrafts/d1', 'emailSuppression/x1'].map((path) => db.read(path)))).toBe(before);

  expect((await message('ann', 'm1')).status).toBe(200);
  expect((await send('resend', 'ann', { messageId: 'm1' })).status).toBe(200);
  expect((await send('drafts/send', 'ann', { id: 'd1' })).status).toBe(200);
  expect((await send('suppressions', 'ann', { id: 'x1' }, { method: 'DELETE' })).status).toBe(200);
  expect(mockSent).toHaveLength(2);
  expect(db.read('emailDrafts/d1')).toBeUndefined();
  expect(db.read('emailSuppression/x1')).toBeUndefined();
});

it('keeps when a draft was started when it is saved again', async () => {
  const started = db.read('emailDrafts/d1').createdAt;
  expect((await send('drafts', 'ann', { id: 'd1', siteId: 's1', to: 'client@example.test', subject: 'New words', body: '<p>Yo</p>', mode: 'custom' })).status).toBe(200);
  expect(db.read('emailDrafts/d1')).toMatchObject({ userId: 'ann', subject: 'New words', createdAt: started });
});

const custom = (as, extra) => send('custom-send', as, { siteId: 's1', to: 'client@example.test', subject: 'Hello', html: '<p>Hi</p>', ...extra });

it('sends in the name of the signed-in business, from our own address', async () => {
  const res = await custom('ann', {});
  expect(res.status).toBe(200);
  expect(mockSent[0]).toMatchObject({ To: 'client@example.test', From: 'no-reply@studio.test', Subject: 'Hello' });
  expect(mockSent[0].HtmlBody).toContain('Sent by Ann Cuts');
  const { messageId } = await res.json();
  expect(db.read(`emailMessages/${messageId}`)).toMatchObject({ userId: 'ann', siteId: 's1', status: 'sent', templateKey: 'custom' });

  expect((await custom('ann', { userId: 'bob' })).status).toBe(403);
  expect((await custom('ann', { siteId: 'elsewhere' })).status).toBe(403);
  expect(mockSent).toHaveLength(1);
});

it('sends to one person at a time', async () => {
  for (const to of ['a@x.test,b@x.test', 'a@x.test b@x.test', 'nobody', ['a@x.test'], '']) {
    expect((await custom('ann', { to })).status).toBe(400);
  }
  expect(mockSent).toEqual([]);
});

it('stops at the daily limit of the plan', async () => {
  await custom('ann', {});
  expect(db.read(`emailQuotaUsage/ann_${today()}`).count).toBe(1);
  await db.doc(`emailQuotaUsage/ann_${today()}`).set({ userId: 'ann', count: 50 });
  expect((await custom('ann', {})).status).toBe(429);
  expect((await send('resend', 'ann', { messageId: 'm1' })).status).toBe(429);
  expect((await send('drafts/send', 'ann', { id: 'd1' })).status).toBe(429);
  expect(mockSent).toHaveLength(1);
  expect(db.read('emailDrafts/d1')).toBeDefined();
  expect(await (await get('quota', 'ann', 'userId=ann')).json()).toMatchObject({ usage: 50, limit: 50, tier: 'free' });
  expect((await get('quota', 'bob', 'userId=ann')).status).toBe(403);
});

it('stops marketing to someone who unsubscribed, but not receipts', async () => {
  await custom('ann', { to: 'fan@example.test', marketing: true });
  const link = mockSent[0].Headers.find((h) => h.Name === 'List-Unsubscribe').Value.slice(1, -1);
  const token = new URL(link).searchParams.get('token');
  expect(mockSent[0].HtmlBody).toContain(`href="${link}"`);
  // Opening the link only asks: mail scanners open every link they see.
  expect(await (await route('unsubscribe').GET(call(`/api/email/unsubscribe?token=${token}`))).text()).toContain('<form method="post">');
  expect((await (await get('suppressions', 'ann', 'siteId=s1')).json()).suppressions).toHaveLength(1);
  // Gmail's own unsubscribe button posts to the link.
  expect((await route('unsubscribe').POST(call(`/api/email/unsubscribe?token=${token}`, { method: 'POST' }))).status).toBe(200);

  expect((await custom('ann', { to: 'Fan@example.test', marketing: true })).status).toBe(409);
  expect(mockSent).toHaveLength(1);
  expect((await custom('ann', { to: 'fan@example.test' })).status).toBe(200);
  expect((await (await get('suppressions', 'ann', 'siteId=s1')).json()).suppressions.map((s) => s.email)).toContain('fan@example.test');
});

it('still honours people who unsubscribed before accounts were part of the record', async () => {
  await db.doc('emailSuppression/old').set({ scope: 'site:s1', email: 'gone@example.test', createdAt: yesterday() });
  expect((await custom('ann', { to: 'gone@example.test', marketing: true })).status).toBe(409);
});

it('refuses a made-up unsubscribe link', async () => {
  const forged = Buffer.from(`client@example.test|site:ann/s1|${Date.now()}|nope`).toString('base64url');
  expect((await route('unsubscribe').GET(call(`/api/email/unsubscribe?token=${forged}`))).status).toBe(400);
});

it('has no guessable secret for unsubscribe links on the live site', () => {
  const { createUnsubToken, parseUnsubToken } = require('@/lib/email/suppression');
  const before = { secret: process.env.EMAIL_UNSUB_HMAC_SECRET, env: process.env.NODE_ENV };
  delete process.env.EMAIL_UNSUB_HMAC_SECRET;
  const guessed = createUnsubToken({ email: 'a@x.test', scope: 'site:ann/s1' });
  process.env.NODE_ENV = 'production';
  try {
    expect(() => createUnsubToken({ email: 'a@x.test', scope: 'site:ann/s1' })).toThrow('EMAIL_UNSUB_HMAC_SECRET');
    expect(parseUnsubToken(guessed)).toBeNull();
  } finally {
    process.env.EMAIL_UNSUB_HMAC_SECRET = before.secret;
    process.env.NODE_ENV = before.env;
  }
});

it('sends tests only to the person asking, and not without end', async () => {
  const body = { mode: 'custom', siteId: 's1', subject: 'Try', html: '<p>Hi</p>' };
  expect((await send('test-send', 'ann', body, { headers: { 'x-test-recipient': 'victim@example.test' } })).status).toBe(200);
  expect(mockSent.map((email) => email.To)).toEqual(['ann@example.test']);
  expect(db.read(`emailQuotaUsage/ann_${today()}`)).toBeUndefined();
  await db.doc('rate_limits/email-test:ann').set({ count: 1000, startedAt: Date.now() });
  expect((await send('test-send', 'ann', body)).status).toBe(429);
});

it('lets a business send its shop emails, and never our own account emails', async () => {
  const shipped = { siteId: 's1', to: 'client@example.test', templateKey: 'order.shipped', data: { order: { id: 'o1', items: [] } } };
  const reset = { siteId: 's1', to: 'client@example.test', templateKey: 'password.reset', data: { resetUrl: 'https://evil.test' } };
  expect((await send('send', 'ann', shipped)).status).toBe(200);
  expect((await send('send', 'ann', reset)).status).toBe(400);
  expect((await send('test-send', 'ann', { ...reset, mode: 'template' })).status).toBe(400);
  expect((await send('send', undefined, reset)).status).toBe(401);
  expect((await send('send', undefined, reset, { headers: { 'x-email-internal-key': 'wrong' } })).status).toBe(401);
  expect(mockSent).toHaveLength(1);
  expect((await send('send', undefined, { ...reset, siteId: undefined }, { headers: { 'x-email-internal-key': 'internal-key' } })).status).toBe(200);
  expect(mockSent).toHaveLength(2);
  expect((await (await get('templates', 'ann')).json()).templates.every((t) => t.audience === 'site-user')).toBe(true);
});

it('lets a business block an address for its own site only', async () => {
  expect((await send('suppressions', 'ann', { siteId: 's1', email: 'New@example.test' })).status).toBe(200);
  expect((await send('suppressions', 'ann', { scope: 'platform-mkt', email: 'all@example.test' })).status).toBe(403);
  expect((await get('suppressions', 'ann', 'scope=platform-mkt')).status).toBe(403);
  expect((await get('suppressions', 'root', 'scope=platform-mkt')).status).toBe(200);
  expect((await custom('ann', { to: 'new@example.test', marketing: true })).status).toBe(409);
});

it('shows incoming email to admins only', async () => {
  expect((await get('inbound', 'ann')).status).toBe(403);
  expect((await get('inbound', 'root')).status).toBe(200);
});

it('believes delivery reports only when they carry our secret', async () => {
  const bounce = { RecordType: 'Bounce', Type: 'HardBounce', MessageID: 'pm-ann', Email: 'Client@example.test' };
  const report = (headers) => send('events', undefined, bounce, { headers });
  expect((await report({})).status).toBe(503);
  process.env.POSTMARK_WEBHOOK_SECRET = 'hook';
  expect((await report({})).status).toBe(401);
  expect((await report({ 'x-postmark-webhook-secret': 'nope' })).status).toBe(401);
  expect(db.read('emailMessages/m1').status).toBe('delivered');

  await db.doc('emailSuppression/x1').delete();
  expect((await report({ 'x-postmark-webhook-secret': 'hook' })).status).toBe(200);
  expect(db.read('emailMessages/m1').status).toBe('bounced');
  expect((await custom('ann', { marketing: true })).status).toBe(409);
});

it('stores incoming email only when it carries our secret', async () => {
  const mail = { From: 'a@x.test', Subject: 'Hi' };
  expect((await send('inbound', undefined, mail)).status).toBe(503);
  process.env.INBOUND_SECRET = 'in';
  expect((await send('inbound', undefined, mail, { headers: { 'x-inbound-secret': 'nope' } })).status).toBe(401);
  expect((await send('inbound', undefined, mail, { headers: { 'x-inbound-secret': 'in' } })).status).toBe(200);
});

it('limits how often someone can have the AI write emails', async () => {
  await db.doc('rate_limits/email-ai:ann').set({ count: 1000, startedAt: Date.now() });
  expect((await send('ai/generate', 'ann', { prompt: 'A spring offer' })).status).toBe(429);
});

it('sends customer replies to the business', async () => {
  await custom('ann', {});
  await send('send', 'ann', { siteId: 's1', to: 'client@example.test', templateKey: 'order.shipped', data: { order: { id: 'o1', items: [] } }, replyTo: 'someone@else.test' });
  await db.doc('users/ann/sites/s1').set({ name: 'Ann Cuts', supportEmail: 'hello@anncuts.test' });
  await custom('ann', {});
  expect(mockSent.map((email) => email.ReplyTo)).toEqual(['ann@example.test', 'ann@example.test', 'hello@anncuts.test']);
});

it('pages through every message once, with dates a browser can read', async () => {
  for (const hour of [1, 2, 3]) {
    await db.doc(`emailMessages/h${hour}`).set({ userId: 'ann', siteId: 's1', to: 'c@x.test', status: 'sent', createdAt: Timestamp.fromMillis(hour * 3600000) });
  }
  const seen = [];
  let cursor = '';
  do {
    const page = await (await get('messages', 'ann', `siteId=s1&limit=2&cursor=${cursor}`)).json();
    seen.push(...page.messages);
    cursor = page.nextCursor;
  } while (cursor && seen.length < 9);
  expect(seen.map((m) => m.id)).toEqual(['m1', 'h3', 'h2', 'h1']);
  expect(seen[3].createdAt).toBe('1970-01-01T01:00:00.000Z');
});

it('starts a subject test only on your own site', async () => {
  const test = { siteId: 's1', testName: 'Spring', variants: [{ name: 'A' }, { name: 'B' }] };
  expect((await send('analytics/ab-tests', 'ann', { ...test, siteId: 'elsewhere' })).status).toBe(403);
  const res = await send('analytics/ab-tests', 'ann', test);
  expect(res.status).toBe(200);
  const { testId } = (await res.json()).test;
  expect(db.read(`emailABTests/${testId}`)).toMatchObject({ userId: 'ann', siteId: 's1' });
});

it('previews a template in the look of your own site', async () => {
  const body = { templateKey: 'site.user.verification', data: { verificationUrl: 'https://studio.test/v' }, siteId: 's1' };
  expect((await (await send('templates/preview', 'ann', body)).json()).subject).toBe('Verify your Ann Cuts email');
  expect((await (await send('templates/preview', 'bob', body)).json()).subject).toBe('Verify your Copy email');
  expect((await send('templates/preview', 'ann', { ...body, siteId: 'elsewhere' })).status).toBe(403);
});

it('shows the sending count for our own address, whatever is asked for', async () => {
  await custom('ann', {});
  expect(await (await get('warmup/stats', 'ann', 'siteId=s1&domain=rival.test')).json()).toMatchObject({ domain: 'studio.test', count: 1 });
});

it('gives back the send when the provider refuses it', async () => {
  const { ServerClient } = require('postmark');
  jest.spyOn(ServerClient.prototype, 'sendEmail').mockRejectedValue(Object.assign(new Error('Refused'), { code: 300 }));
  expect((await custom('ann', {})).status).toBe(502);
  expect(db.read(`emailQuotaUsage/ann_${today()}`).count).toBe(0);
});

it('sends the same request once when it is repeated', async () => {
  const shipped = { siteId: 's1', to: 'client@example.test', templateKey: 'order.shipped', data: { order: { id: 'o1', items: [] } } };
  const first = await (await send('send', 'ann', shipped, { headers: { 'idempotency-key': 'k1' } })).json();
  const again = await (await send('send', 'ann', shipped, { headers: { 'idempotency-key': 'k1' } })).json();
  expect(again.messageId).toBe(first.messageId);
  expect(mockSent).toHaveLength(1);
  // Someone else's key is their own.
  await send('send', 'bob', shipped, { headers: { 'idempotency-key': 'k1' } });
  expect(mockSent).toHaveLength(2);
});
