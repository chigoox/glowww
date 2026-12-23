// Contact forms: a visitor sends one from a live site, and only its owner reads it.
jest.mock('@/lib/firebaseAdmin', () => {
  const state = { adminDb: null, adminAuth: null };
  return { __esModule: true, get adminDb() { return state.adminDb; }, get db() { return state.adminDb; }, get adminAuth() { return state.adminAuth; }, state };
});
const mockPost = { sent: [], failure: null };
jest.mock('postmark', () => ({
  ServerClient: class {
    async sendEmail(email) {
      if (mockPost.failure) throw mockPost.failure;
      mockPost.sent.push(email);
      return { MessageID: `pm-${mockPost.sent.length}` };
    }
  }
}));

Object.assign(process.env, { PLATFORM_BASE_URL: 'https://studio.test', POSTMARK_TOKEN_PLATFORM_TRANS: 'platform', EMAIL_UNSUB_HMAC_SECRET: 'unsubscribe-secret' });

const { state: firebase } = require('@/lib/firebaseAdmin');
const { openingTab } = require('@/lib/dashboard');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const { newPage } = require('@/lib/sites');
const { POST: send } = require('@/app/api/forms/route');
const inbox = require('@/app/api/messages/route');

const node = (type, more) => ({ type: { resolvedName: type }, displayName: type, props: {}, nodes: [], linkedNodes: {}, ...more });
const input = (props) => node('FormInput', { props });
const content = {
  ROOT: node('Root', { nodes: ['form'] }),
  form: node('Form', { props: { formTitle: 'Ask me anything' }, linkedNodes: { form_drop_area: 'area' } }),
  area: node('FormInputDropArea', { nodes: ['name', 'mail', 'words'] }),
  name: input({ inputType: 'text', labelText: 'Name', required: true }),
  mail: input({ inputType: 'email', labelText: 'Email', required: true }),
  words: input({ inputType: 'textarea', labelText: 'Message' })
};
const filled = { name: 'Bo Diaz', mail: 'bo@example.test', words: 'Can you do <b>Friday</b>?' };

let db;
beforeEach(() => {
  const page = { ...newPage({ name: 'Contact', content }), createdAt: new Date(1) };
  db = createFakeFirestore({
    'users/ann': { username: 'ann', email: 'ann@example.test' },
    'users/bob': { username: 'bob' },
    'users/ann/sites/live': { name: 'Ann Cuts', userId: 'ann', isPublished: true },
    'users/ann/sites/live/pages/contact': page,
    'users/ann/sites/draft': { name: 'Secret', userId: 'ann', isPublished: false },
    'users/ann/sites/draft/pages/contact': page
  });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth();
  Object.assign(mockPost, { sent: [], failure: null });
});

const fill = async ({ from = '1.2.3.4', ...more } = {}) => {
  const response = await send(call('/api/forms', {
    method: 'POST', headers: { 'x-forwarded-for': from },
    body: { ownerId: 'ann', siteId: 'live', pageId: 'contact', formId: 'form', values: filled, ...more }
  }));
  return { status: response.status, ...(await response.json()) };
};
const list = async (query = '', as = 'ann') => (await inbox.GET(call(`/api/messages${query}`, { as }))).json();
const change = async (method, body, as = 'ann') => {
  const response = await inbox[method](call('/api/messages', { method, body, as }));
  return { status: response.status, ...(await response.json()) };
};

describe('sending', () => {
  it('reaches the owner, with the questions as the page asks them', async () => {
    expect(await fill()).toMatchObject({ status: 200, ok: true });
    const { messages, unread } = await list();
    expect(unread).toBe(1);
    expect(messages).toEqual([expect.objectContaining({
      siteId: 'live', siteName: 'Ann Cuts', pageName: 'Contact', formTitle: 'Ask me anything', name: 'Bo Diaz', email: 'bo@example.test', read: false,
      answers: [
        { label: 'Name', type: 'text', value: 'Bo Diaz' }, { label: 'Email', type: 'email', value: 'bo@example.test' },
        { label: 'Message', type: 'textarea', value: 'Can you do <b>Friday</b>?' }
      ],
      createdAt: expect.any(Number)
    })]);
  });

  it('is emailed to the owner, who can answer the visitor by replying', async () => {
    await fill();
    expect(mockPost.sent).toHaveLength(1);
    const [email] = mockPost.sent;
    expect(email).toMatchObject({ To: 'ann@example.test', ReplyTo: 'bo@example.test', Subject: 'New message from Bo Diaz on Ann Cuts' });
    expect(email.HtmlBody).toContain('Can you do &lt;b&gt;Friday&lt;/b&gt;?');
    const link = new URL(email.HtmlBody.match(/href="(https:\/\/studio\.test\/dashboard[^"]*)"/)[1]);
    expect(openingTab(link.search)).toBe('messages');
  });

  it("does not use up the owner's own emails, or anyone could by filling in their form", async () => {
    await fill();
    expect(mockPost.sent).toHaveLength(1);
    expect((await db.collection('emailQuotaUsage').get()).size).toBe(0);
  });

  it('still counts as sent when the email cannot go out', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockPost.failure = new Error('Postmark is down');
    expect(await fill()).toMatchObject({ status: 200, ok: true });
    expect((await list()).messages).toHaveLength(1);
    quiet.mockRestore();
  });

  it('keeps a name from breaking the subject of the email', async () => {
    await fill({ values: { ...filled, name: 'Bo\r\nBcc: everyone@example.test' } });
    expect(mockPost.sent[0].Subject).not.toMatch(/[\r\n]/);
  });

  it('says what to fix, field by field, and keeps nothing', async () => {
    expect(await fill({ values: { mail: 'bo' } })).toMatchObject({
      status: 400, ok: false, problems: { name: 'Fill in this field', mail: 'Enter an email address, like name@example.com' }
    });
    expect((await list()).messages).toEqual([]);
  });

  it('does not take a form nobody filled in', async () => {
    const page = await db.doc('users/ann/sites/live/pages/contact').get();
    const easy = { ...content, name: input({ labelText: 'Name' }), mail: input({ labelText: 'Email' }) };
    await db.doc('users/ann/sites/live/pages/contact').set({ ...page.data(), content: newPage({ name: 'Contact', content: easy }).content });
    expect(await fill({ values: {} })).toMatchObject({ status: 400, error: 'Fill in the form before you send it' });
    expect((await list()).messages).toEqual([]);
  });

  it('does not take more than anyone would write', async () => {
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`t${i}`, input({ labelText: `Q${i}` })]));
    const page = await db.doc('users/ann/sites/live/pages/contact').get();
    const long = { ...content, ...many, area: node('FormInputDropArea', { nodes: Object.keys(many) }) };
    await db.doc('users/ann/sites/live/pages/contact').set({ ...page.data(), content: newPage({ name: 'Contact', content: long }).content });
    expect(await fill({ values: Object.fromEntries(Object.keys(many).map((id) => [id, 'x'.repeat(4000)])) })).toMatchObject({ status: 400 });
    expect((await list()).messages).toEqual([]);
  });

  it.each([
    ['a draft', { siteId: 'draft' }], ['a site that is not there', { siteId: 'nope' }], ['somebody else', { ownerId: 'bob' }],
    ['a page that is not there', { pageId: 'nope' }], ['a form that is not there', { formId: 'nope' }], ['a block that is not a form', { formId: 'name' }],
    ['a path', { siteId: 'live/pages/contact' }], ['no site', { siteId: undefined }]
  ])('refuses %s', async (_, more) => {
    const answer = await fill(more);
    expect([400, 404]).toContain(answer.status);
    expect(answer.error).toBeTruthy();
    expect((await list()).messages).toEqual([]);
    expect(mockPost.sent).toEqual([]);
  });

  it('slows down one visitor who keeps sending, without stopping the others', async () => {
    for (let i = 0; i < 5; i++) expect((await fill()).status).toBe(200);
    expect(await fill()).toMatchObject({ status: 429, code: 'RATE_LIMITED' });
    expect((await fill({ from: '5.6.7.8' })).status).toBe(200);
  });

  it('stops a flood on one site from many places', async () => {
    let last;
    for (let i = 0; i < 101; i++) last = await fill({ from: `10.0.0.${i}` });
    expect(last).toMatchObject({ status: 429, code: 'RATE_LIMITED' });
    expect(db.read('users/ann')).toBeTruthy();
  });

  it('puts what a robot fills in with the junk, unread by email but not thrown away', async () => {
    expect((await fill({ leaveEmpty: 'http://spam.test' })).status).toBe(200);
    expect(mockPost.sent).toEqual([]);
    expect(await list()).toMatchObject({ messages: [], unread: 0 });
    expect((await list('?folder=junk')).messages).toHaveLength(1);
  });
});

describe('reading', () => {
  const seed = async (id, more) => db.doc(`users/ann/messages/${id}`).set({ createdAt: 1, read: false, junk: false, answers: [], name: id, ...more });

  it('is for the owner alone', async () => {
    await fill();
    expect((await list('', 'bob')).messages).toEqual([]);
    expect((await inbox.GET(call('/api/messages'))).status).toBe(401);
    const [{ id }] = (await list()).messages;
    expect((await change('PATCH', { id, read: true }, 'bob')).status).toBe(404);
    expect((await change('DELETE', { id }, 'bob')).status).toBe(404);
    expect((await list()).messages).toHaveLength(1);
  });

  it('comes newest first, a page at a time', async () => {
    for (let n = 1; n <= 5; n++) await seed(`m${n}`, { createdAt: n });
    const first = await list('?limit=2');
    expect(first.messages.map(({ id }) => id)).toEqual(['m5', 'm4']);
    expect(first.unread).toBe(5);
    const second = await list(`?limit=2&cursor=${first.nextCursor}`);
    expect(second.messages.map(({ id }) => id)).toEqual(['m3', 'm2']);
    expect((await list(`?limit=2&cursor=${second.nextCursor}`))).toMatchObject({ messages: [{ id: 'm1' }], nextCursor: null });
  });

  it('can be marked read and unread, moved to junk and back, and deleted', async () => {
    await seed('m1');
    expect(await change('PATCH', { id: 'm1', read: true })).toMatchObject({ ok: true, unread: 0 });
    expect(await change('PATCH', { id: 'm1', read: false })).toMatchObject({ ok: true, unread: 1 });
    await change('PATCH', { id: 'm1', junk: true });
    expect((await list()).messages).toEqual([]);
    expect((await list('?folder=junk')).messages).toHaveLength(1);
    await change('PATCH', { id: 'm1', junk: false });
    expect((await list()).messages).toHaveLength(1);
    expect((await change('DELETE', { id: 'm1' })).ok).toBe(true);
    expect((await list()).messages).toEqual([]);
  });

  it('changes nothing else about a message', async () => {
    await seed('m1', { name: 'Bo' });
    expect((await change('PATCH', { id: 'm1', name: 'Someone', answers: [] })).status).toBe(400);
    expect((await change('PATCH', { id: 'm1', read: 'yes' })).status).toBe(400);
    expect((await change('PATCH', { id: '../x', read: true })).status).toBe(400);
    expect(db.read('users/ann/messages/m1').name).toBe('Bo');
  });
});
