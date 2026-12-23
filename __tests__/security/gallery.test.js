// The template gallery, on /templates and in the dashboard, and making a site from
// what is in it.
jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const gallery = require('@/app/api/gallery/route');
const sites = require('@/app/api/user/sites/route');
const { POST: track } = require('@/app/api/analytics/track/route');
const templates = require('@/app/api/templates/route');
const { getPage, getSitePages } = require('@/lib/sites');

const day = (n) => new Date(Date.UTC(2026, 5, n));
const page = JSON.stringify({
  ROOT: { type: { resolvedName: 'Root' }, isCanvas: true, props: {}, displayName: 'Root', custom: {}, parent: null, nodes: ['a'], linkedNodes: {} },
  a: { type: { resolvedName: 'Text' }, props: { text: '<b>Fades from</b> $25' }, displayName: 'Text', custom: {}, parent: 'ROOT', nodes: [], linkedNodes: {} }
});
const template = (more) => ({
  name: 'Fade', description: 'For barbers', category: 'business', tags: ['Dark'], jsonData: page, thumbnail: '', isActive: true, isListed: true,
  createdBy: 'ann', creatorDisplayName: 'ann@example.test', price: 0, type: 'free', usageCount: 0, downloadCount: 0, averageRating: 0, totalRatings: 0,
  ratings: [{ userId: 'cy', score: 4 }], createdAt: day(1), ...more
});

let db;
const seed = (records) => {
  db = createFakeFirestore({ 'users/ann': { username: 'ann' }, 'users/bob': { username: 'bob' }, ...records });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth({});
};
const shown = async (as) => (await (await gallery.GET(call('/api/gallery', { as }))).json()).templates;
const ids = async (as) => (await shown(as)).map(({ id }) => id);

describe('the gallery', () => {
  it('is open to anyone, and sends only what a card shows', async () => {
    seed({ 'pageTemplates/fade': template({ thumbnail: 'https://cdn.example.test/fade.png', usageCount: 3, averageRating: 4, totalRatings: 1 }) });
    expect(await shown()).toEqual([{
      id: 'fade', name: 'Fade', description: 'For barbers', category: 'business', tags: ['Dark'], picture: 'https://cdn.example.test/fade.png',
      maker: 'Community member', uses: 3, rating: 4, ratings: 1, createdAt: day(1).toISOString()
    }]);
  });

  it('shows the first words on a template that has no picture', async () => {
    seed({ 'pageTemplates/fade': template() });
    expect((await shown())[0]).toMatchObject({ picture: null, words: ['Fades from $25'] });
  });

  it('leaves out private ones, ones taken down, damaged ones and ones nobody can pay for yet', async () => {
    seed({
      'pageTemplates/ok': template(),
      'pageTemplates/private': template({ isListed: false }),
      'pageTemplates/down': template({ isActive: false }),
      'pageTemplates/damaged': template({ jsonData: 'not a page' }),
      'pageTemplates/priced': template({ price: 9, type: 'paid' })
    });
    expect(await ids()).toEqual(['ok']);
    expect(await ids('bob')).toEqual(['ok']);
  });

  it('shows people everything of their own, and why one was taken down', async () => {
    seed({
      'pageTemplates/private': template({ isListed: false }),
      'pageTemplates/down': template({ isActive: false, reviewNotes: 'Links to a scam' }),
      'pageTemplates/priced': template({ price: 9 }),
      'pageTemplates/other': template({ createdBy: 'bob', reviewNotes: 'fine' })
    });
    const mine = Object.fromEntries((await shown('ann')).map((card) => [card.id, card]));
    expect(mine.private).toMatchObject({ mine: true, shared: false });
    expect(mine.down).toMatchObject({ mine: true, takenDown: 'Links to a scam' });
    expect(mine.priced).toMatchObject({ mine: true, shared: true });
    expect(mine.other.mine).toBeUndefined();
    expect(JSON.stringify(mine.other)).not.toContain('fine');
  });

  it('puts what we picked first, then what is used most', async () => {
    seed({
      'pageTemplates/quiet': template(),
      'pageTemplates/popular': template({ usageCount: 500, averageRating: 5 }),
      'pageTemplates/pick': template({ isFeatured: true })
    });
    expect(await ids()).toEqual(['pick', 'popular', 'quiet']);
    const [pick, popular] = await shown();
    expect(pick.why).toBe('Picked by our team');
    expect(popular.why).toBeUndefined();
  });

  it('follows what someone opens, for that person only', async () => {
    seed({ 'pageTemplates/yoga': template({ category: 'fitness', usageCount: 40 }), 'pageTemplates/fade': template() });
    await track(call('/api/analytics/track', { method: 'POST', as: 'bob', body: { type: 'view', templateId: 'x', category: 'business', tags: ['dark'] } }));
    expect((await shown('bob'))[0]).toMatchObject({ id: 'fade', why: 'Like ones you opened' });
    expect(await ids('ann')).toEqual(['yoga', 'fade']);
    expect(await ids()).toEqual(['yoga', 'fade']);
  });

  it('finds an old one we picked behind many newer ones', async () => {
    seed({
      'pageTemplates/pick': template({ isFeatured: true, createdAt: day(1) }),
      ...Object.fromEntries(Array.from({ length: 210 }, (_, n) => [`pageTemplates/new${n}`, template({ createdAt: day(2 + (n % 20)) })]))
    });
    expect((await ids())[0]).toBe('pick');
  });
});

describe('making a site from a template', () => {
  const make = (as, templateId, more) => sites.POST(call('/api/user/sites', { method: 'POST', as, body: { name: 'Bob Cuts', templateId, ...more } }));
  const homeOf = async (uid, { id }) => (await getPage(uid, id, (await getSitePages(uid, id))[0].id)).content;

  it('starts with what is on the template, and counts it as used', async () => {
    seed({ 'pageTemplates/fade': template() });
    const response = await make('bob', 'fade');
    expect(response.status).toBe(200);
    expect(await homeOf('bob', (await response.json()).site)).toEqual(JSON.parse(page));
    expect(db.read('pageTemplates/fade')).toMatchObject({ usageCount: 1, jsonData: page });
  });

  // The editor used to turn the page into text twice.
  it.each([['an object', JSON.parse(page)], ['text wrapped twice', JSON.stringify(page)]])('reads a template kept as %s', async (_, jsonData) => {
    seed({ 'pageTemplates/fade': template({ jsonData }) });
    expect(await ids('bob')).toEqual(['fade']);
    expect(await homeOf('bob', (await (await make('bob', 'fade')).json()).site)).toEqual(JSON.parse(page));
  });

  it('lets makers use their own private and priced ones, without counting it', async () => {
    seed({ 'pageTemplates/own': template({ isListed: false, price: 9 }) });
    expect((await make('ann', 'own')).status).toBe(200);
    expect(db.read('pageTemplates/own').usageCount).toBe(0);
  });

  it.each([
    ['private', { isListed: false }], ['taken down', { isActive: false }], ['priced', { price: 9 }], ['damaged', { jsonData: '{}' }]
  ])('refuses one that is %s, and makes nothing', async (_, more) => {
    seed({ 'pageTemplates/t': template(more) });
    const response = await make('bob', 't');
    expect(response.status).toBe(404);
    expect((await response.json()).error).toBe("That template can't be used any more. Pick another one.");
    expect((await db.collection('users/bob/sites').get()).size).toBe(0);
  });

  it('refuses a template that does not exist, or a path to something else', async () => {
    seed({});
    expect((await make('bob', 'gone')).status).toBe(404);
    expect((await make('bob', '../users/ann')).status).toBe(404);
    expect((await make('bob', { id: 'x' })).status).toBe(404);
  });

  it('does not count a template when the plan has no room for the site', async () => {
    seed({ 'users/bob/sites/s1': { id: 's1', subdomain: 'one' }, 'pageTemplates/fade': template() });
    expect((await (await make('bob', 'fade')).json()).code).toBe('SITE_LIMIT');
    expect(db.read('pageTemplates/fade').usageCount).toBe(0);
  });
});

describe('putting a template on a page in the editor', () => {
  const open = async (as, templateId) => {
    const response = await gallery.POST(call('/api/gallery', { method: 'POST', as, body: { templateId } }));
    return { status: response.status, ...(await response.json()) };
  };

  it('hands over the page as text the editor can load, and counts it as used', async () => {
    seed({ 'pageTemplates/fade': template({ jsonData: JSON.stringify(page) }) });
    expect(JSON.parse((await open('bob', 'fade')).page)).toEqual(JSON.parse(page));
    expect(db.read('pageTemplates/fade').usageCount).toBe(1);
  });

  it('does not count makers using their own', async () => {
    seed({ 'pageTemplates/fade': template({ isListed: false }) });
    expect((await open('ann', 'fade')).status).toBe(200);
    expect(db.read('pageTemplates/fade').usageCount).toBe(0);
  });

  it('refuses the same ones a new site would, and people who are not signed in', async () => {
    seed({ 'pageTemplates/private': template({ isListed: false }), 'pageTemplates/priced': template({ price: 9 }), 'pageTemplates/fade': template() });
    expect(await open('bob', 'private')).toMatchObject({ status: 404, error: "That template can't be used any more. Pick another one." });
    expect((await open('bob', 'priced')).status).toBe(404);
    expect((await open('bob', 'gone')).status).toBe(404);
    expect((await open(undefined, 'fade')).status).toBe(401);
    expect(db.read('pageTemplates/fade').usageCount).toBe(0);
  });
});

describe('saving a page as a template', () => {
  const save = async (as, body) => {
    const response = await templates.POST(call('/api/templates?action=save', { method: 'POST', as, body: { name: 'Open late', description: 'For late shops', category: 'business', jsonData: page, ...body } }));
    return { status: response.status, ...(await response.json()) };
  };
  beforeEach(() => seed({}));

  it('doesn’t send its users’ customers to its maker’s bookings', async () => {
    const block = (resolvedName, props, nodes = []) => ({ type: { resolvedName }, props, nodes, linkedNodes: {} });
    const { templateId } = await save('ann', { jsonData: JSON.stringify({ ROOT: block('Root', {}, ['b']), b: block('Booking', { business: 'fadehouse', buttonText: 'Get a chair' }) }) });
    expect(JSON.parse(db.read(`pageTemplates/${templateId}`).jsonData).b.props).toEqual({ business: '', buttonText: 'Get a chair' });
  });

  it('keeps it for its maker alone until they share it', async () => {
    const { status, templateId } = await save('ann');
    expect(status).toBe(201);
    expect(await shown('ann')).toMatchObject([{ id: templateId, name: 'Open late', mine: true, shared: false }]);
    expect(await ids('bob')).toEqual([]);

    const shared = await save('ann', { isListed: true });
    expect(await ids('bob')).toEqual([shared.templateId]);
  });

  it('is always free, because nobody can pay for one', async () => {
    const { templateId } = await save('ann', { isListed: true, type: 'paid', price: 20 });
    expect(db.read(`pageTemplates/${templateId}`)).toMatchObject({ type: 'free', price: 0 });
    expect(await ids('bob')).toEqual([templateId]);
  });

  it('straightens out a page that was turned into text twice', async () => {
    const { templateId } = await save('ann', { jsonData: JSON.stringify(page) });
    expect(JSON.parse(db.read(`pageTemplates/${templateId}`).jsonData)).toEqual(JSON.parse(page));
  });

  it.each([
    ['no name', { name: '  ' }, 'Give the template a name'],
    ['a page that cannot be read', { jsonData: '{"a":1}' }, "This page can't be read, so it can't be saved as a template"],
    ['a page too big to keep', { jsonData: JSON.stringify({ ...JSON.parse(page), big: 'x'.repeat(950_000) }) }, 'This page is too big to save as a template. Pictures pasted into the page are often why: upload them instead.'],
    ['a picture that is not a link', { thumbnail: 'data:image/png;base64,AAAA' }, 'That picture could not be used. Upload it again.']
  ])('refuses %s, and says so', async (_, body, error) => {
    expect(await save('ann', body)).toMatchObject({ status: 400, error });
    expect(await ids('ann')).toEqual([]);
  });

  it('needs someone signed in', async () => {
    expect((await save(undefined)).status).toBe(401);
  });
});
