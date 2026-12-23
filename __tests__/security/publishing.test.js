// Publishing gives visitors a copy of the site. Whatever its owner changes afterwards stays
// between them and the editor until they publish again.
jest.mock('@/lib/firebaseAdmin', () => {
  const state = { adminDb: null, adminAuth: null };
  return { __esModule: true, get adminDb() { return state.adminDb; }, get adminAuth() { return state.adminAuth; }, state };
});

const { state: firebase } = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const { newPage } = require('@/lib/sites');
const { hasChanges } = require('@/lib/publishing');
const { fetchSiteAndPages } = require('@/lib/seo');
const route = require('@/app/api/user/sites/publish/route');
const { GET: open } = require('@/app/api/public/site/route');
const { POST: sendForm } = require('@/app/api/forms/route');

const node = (type, more) => ({ type: { resolvedName: type }, displayName: type, props: {}, nodes: [], linkedNodes: {}, parent: 'ROOT', ...more });
const saying = (words) => ({ ROOT: node('Root', { nodes: ['t'], parent: null }), t: node('Text', { props: { text: words } }) });
const page = (id, words, more) => ({ ...newPage({ name: id, content: saying(words), ...more }), id, createdAt: new Date(1), updatedAt: new Date(1) });

let db;
beforeEach(() => {
  db = createFakeFirestore({
    'users/ann': { username: 'ann' },
    'users/bob': { username: 'bob' },
    'users/ann/sites/s1': { name: 'Ann Cuts', subdomain: 'anncuts', userId: 'ann', isPublished: false },
    'users/ann/sites/s1/pages/home': page('home', 'Fades $30', { isHome: true }),
    'users/ann/sites/s1/pages/team': page('team', 'Just Ann')
  });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth();
});

const send = (method) => async (as = 'ann', siteId = 's1') => {
  const response = await route[method](call('/api/user/sites/publish', { method, as, body: { siteId } }));
  return { status: response.status, ...(await response.json()) };
};
const publish = send('POST');
const unpublish = send('DELETE');
const see = async ({ as, ...where } = {}) => {
  const response = await open(call(`/api/public/site?${new URLSearchParams({ username: 'ann', site: 'anncuts', ...where })}`, { as }));
  const { page: seen, ...rest } = await response.json();
  return { status: response.status, ...rest, words: seen?.content.t.props.text };
};
const pages = 'users/ann/sites/s1/pages';
const edit = (id, words) => db.doc(`${pages}/${id}`).update({ content: page(id, words).content, updatedAt: new Date(Date.now() + 1000) });

describe('publishing', () => {
  it('makes a site public', async () => {
    expect(await see()).toMatchObject({ status: 404 });
    expect(await publish()).toMatchObject({ status: 200, site: { isPublished: true } });
    expect(await see()).toMatchObject({ status: 200, words: 'Fades $30' });
  });

  it('keeps later edits to the owner until they publish again', async () => {
    await publish();
    await edit('home', 'Fades $3');
    expect((await see()).words).toBe('Fades $30');
    await publish();
    expect((await see()).words).toBe('Fades $3');
  });

  it('shows new, renamed and deleted pages only once they are published', async () => {
    await publish();
    await db.doc(`${pages}/shop`).set(page('shop', 'Pomade'));
    await db.doc(`${pages}/home`).update({ name: 'Start' });
    await db.doc(`${pages}/team`).delete();
    const names = async () => (await see()).pages.map(({ name }) => name);

    expect(await names()).toEqual(['Home', 'team']);
    expect(await see({ page: 'shop' })).toMatchObject({ status: 404 });
    expect((await see({ page: 'team' })).words).toBe('Just Ann');

    await publish();
    expect(await names()).toEqual(['Start', 'shop']);
    expect(await see({ page: 'team' })).toMatchObject({ status: 404 });
  });

  it('gives search engines the published words too', async () => {
    await publish();
    await db.doc(`${pages}/home`).update({ seoTitle: 'Half finis' });
    expect((await fetchSiteAndPages('ann', 'anncuts')).pages.find(({ id }) => id === 'home').seoTitle).toBe(null);
  });

  it('remembers when the site first went live', async () => {
    await publish();
    const first = db.read('users/ann/sites/s1').publishedAt;
    await publish();
    expect(first).toBeTruthy();
    expect(db.read('users/ann/sites/s1').publishedAt).toEqual(first);
  });

  it.each([['POST', publish], ['DELETE', unpublish]])('is for the owner only (%s)', async (_, ask) => {
    expect((await ask(null)).status).toBe(401);
    expect((await ask('bob')).status).toBe(404);
    expect((await ask('ann', '../bob')).status).toBeGreaterThanOrEqual(400);
    expect(db.read('users/ann/sites/s1').isPublished).toBe(false);
  });

  it('refuses a site with no pages, as there would be nothing to see', async () => {
    await db.doc('users/ann/sites/empty').set({ name: 'Empty', userId: 'ann', isPublished: false });
    expect(await publish('ann', 'empty')).toMatchObject({ status: 400 });
  });
});

describe('unpublishing', () => {
  it('hides the site, and publishing again shows it as it is now', async () => {
    await publish();
    expect(await unpublish()).toMatchObject({ status: 200, site: { isPublished: false } });
    expect(await see()).toMatchObject({ status: 404 });
    await edit('home', 'Back soon');
    await publish();
    expect((await see()).words).toBe('Back soon');
  });
});

describe('a site published before copies were kept', () => {
  beforeEach(() => db.doc('users/ann/sites/s1').update({ isPublished: true, publishedAt: new Date(5) }));

  it('still shows its pages', async () => expect((await see()).words).toBe('Fades $30'));

  it('keeps its first date when a copy is made', async () => {
    await publish();
    expect(db.read('users/ann/sites/s1').publishedAt.toMillis()).toBe(5);
  });
});

describe('the draft of a published site', () => {
  beforeEach(async () => { await publish(); await edit('home', 'Fades $3'); });

  it('is there for its owner to look at', async () => {
    expect(await see({ draft: '1', as: 'ann' })).toMatchObject({ status: 200, words: 'Fades $3', site: { isPublished: true, isDraft: true } });
  });
  it('is nobody else’s business', async () => {
    expect(await see({ draft: '1' })).toMatchObject({ status: 404 });
    expect(await see({ draft: '1', as: 'bob' })).toMatchObject({ status: 404 });
  });
  it('is not what the owner gets at the usual address', async () => {
    const seen = await see({ as: 'ann' });
    expect(seen.words).toBe('Fades $30');
    expect(seen.site.isDraft).toBe(false);
  });
});

it('takes messages through the form visitors see, not the one being changed', async () => {
  const withForm = (label) => ({
    ROOT: node('Root', { nodes: ['f'], parent: null }),
    f: node('Form', { linkedNodes: { form_drop_area: 'area' } }),
    area: node('FormInputDropArea', { parent: 'f', nodes: ['q'] }),
    q: node('FormInput', { parent: 'area', props: { inputType: 'text', labelText: label } })
  });
  await db.doc(`${pages}/home`).update({ content: newPage({ name: 'home', content: withForm('Your name') }).content });
  await publish();
  await db.doc(`${pages}/home`).update({ content: newPage({ name: 'home', content: withForm('Shoe size') }).content });

  const response = await sendForm(call('/api/forms', { method: 'POST', body: { ownerId: 'ann', siteId: 's1', pageId: 'home', formId: 'f', values: { q: 'Bo' } } }));
  expect(response.status).toBe(200);
  const [message] = (await db.collection('users/ann/messages').get()).docs.map((one) => one.data());
  expect(message.answers).toEqual([expect.objectContaining({ label: 'Your name', value: 'Bo' })]);
});

describe('whether there is something to publish', () => {
  const at = (ms) => ({ toMillis: () => ms });
  const live = { isPublished: true, liveAt: at(100), livePages: 2 };
  const two = [{ updatedAt: at(50) }, { updatedAt: at(100) }];

  it.each([
    ['nothing was touched', live, two, false],
    ['a page was edited', live, [two[0], { updatedAt: at(101) }], true],
    ['a page was deleted', live, [two[0]], true],
    ['a page was added', live, [...two, { updatedAt: at(150) }], true],
    ['the site isn’t published at all', { ...live, isPublished: false }, [], false],
    ['pages have no date, as the oldest don’t', live, [{}, {}], false],
    ['the date is a plain one', { ...live, liveAt: 100 }, [two[0], { updatedAt: new Date(101) }], true]
  ])('%s', (_, site, all, yes) => expect(hasChanges(site, all)).toBe(yes));
});
