// What an admin sees of other people's templates, and what each decision does to the gallery.
import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const review = require('@/app/api/admin/templates/route');
const gallery = require('@/app/api/templates/route');
const suggestions = require('@/app/api/recommendations/route');

const day = (n) => new Date(Date.UTC(2026, 5, n));
const template = (more) => ({
  name: 'Barber', description: 'For barbers', category: 'business', tags: ['dark'], jsonData: '{}', isActive: true, isListed: true,
  createdBy: 'ann', creatorDisplayName: 'Ann B', type: 'free', price: 0, usageCount: 3, downloadCount: 2, averageRating: 4.5, totalRatings: 2, createdAt: day(1), ...more
});
const page = JSON.stringify({
  ROOT: { type: { resolvedName: 'Root' }, props: { text: '' }, nodes: ['a', 'b'] },
  a: { type: { resolvedName: 'Text' }, props: { text: '<b>Fades from</b> $25', color: '#fff' } },
  b: { type: { resolvedName: 'Button' }, props: { text: 'Book now', href: 'https://pay.example.test/x', style: { backgroundImage: 'url(https://cdn.example.test/a.png)' } } }
});

let db;
const seed = (records) => {
  db = createFakeFirestore({ 'users/boss': { tier: 'admin' }, 'users/ann': { tier: 'free', email: 'ann@example.test' }, ...records });
  firebase.adminDb = db;
};
beforeEach(() => { firebase.adminAuth = createFakeAuth(); });

const send = async (method, { query = '', body, as = 'boss' } = {}) => {
  const response = await review[method](call(`/api/admin/templates?${query}`, { method, body, as }));
  return { status: response.status, ...(await response.json()) };
};
const decide = (templateId, action, more) => send('PUT', { body: { templateId, action, ...more } });
const inGallery = async () => (await (await gallery.GET(call('/api/templates?action=list'))).json()).templates.map((t) => t.id);
const byId = async (id, as) => (await (await gallery.GET(call(`/api/templates?action=by-ids&ids=${id}`, { as }))).json()).templates;

describe('the list to review', () => {
  it('sorts templates by what has been decided, newest first', async () => {
    seed({
      'pageTemplates/new': template({ createdAt: day(1) }),
      'pageTemplates/newer': template({ createdAt: day(2) }),
      'pageTemplates/ok': template({ moderationStatus: 'approved', isFeatured: true }),
      'pageTemplates/down': template({ moderationStatus: 'rejected', isActive: false, reviewNotes: 'Uses a brand' })
    });
    const { templates } = await send('GET');
    const of = (state) => templates.filter((t) => t.state === state).map((t) => t.id);
    expect([of('waiting'), of('approved'), of('down')]).toEqual([['newer', 'new'], ['ok'], ['down']]);
    expect(templates.find((t) => t.id === 'ok').featured).toBe(true);
    expect(templates.find((t) => t.id === 'down').reason).toBe('Uses a brand');
  });

  it('leaves out templates their maker keeps to themselves', async () => {
    seed({ 'pageTemplates/mine': template({ isListed: false }) });
    expect((await send('GET')).templates).toEqual([]);
  });

  it('shows the real numbers, and nothing of the page or the maker\'s email', async () => {
    seed({ 'pageTemplates/t1': template({ creatorDisplayName: 'ann@example.test', jsonData: 'the whole page' }) });
    const { templates } = await send('GET');
    expect(templates[0]).toMatchObject({ name: 'Barber', maker: 'Community member', downloads: 2, uses: 3, rating: 4.5, ratings: 2, price: 0, createdAt: day(1).toISOString() });
    expect(JSON.stringify(templates)).not.toMatch(/@|the whole page/);
  });

  it('copes with a template saved with hardly anything on it', async () => {
    seed({ 'pageTemplates/bare': { isListed: true, createdAt: day(1) } });
    expect((await send('GET')).templates[0]).toMatchObject({ id: 'bare', name: 'Untitled', state: 'waiting', downloads: 0, rating: null });
  });

  it('is for admins alone', async () => {
    seed({});
    expect((await send('GET', { as: 'ann' })).status).toBe(403);
  });
});

describe('looking inside one', () => {
  it('lists its words and every address it points to', async () => {
    seed({ 'pageTemplates/t1': template({ jsonData: page }) });
    const answer = await send('GET', { query: 'templateId=t1' });
    expect(answer.words).toEqual(['Fades from $25', 'Book now']);
    expect(answer.links).toEqual(['https://pay.example.test/x', 'https://cdn.example.test/a.png']);
  });

  it('says so when the page cannot be read', async () => {
    seed({ 'pageTemplates/t1': template({ jsonData: 'not a page' }) });
    expect(await send('GET', { query: 'templateId=t1' })).toMatchObject({ status: 200, readable: false, words: [], links: [] });
  });

  it('says when it is gone', async () => {
    seed({});
    expect((await send('GET', { query: 'templateId=t1' })).status).toBe(404);
  });
});

describe('a decision', () => {
  beforeEach(() => seed({ 'pageTemplates/t1': template() }));

  it('takes a template out of the gallery, for everyone but its maker', async () => {
    expect((await decide('t1', 'take-down', { reason: ' Uses a brand ' })).status).toBe(200);
    expect(await inGallery()).toEqual([]);
    expect(await byId('t1', 'bob')).toEqual([]);
    expect(await byId('t1', 'ann')).toHaveLength(1);
    expect(db.read('pageTemplates/t1')).toMatchObject({ moderationStatus: 'rejected', reviewNotes: 'Uses a brand', moderatedBy: 'boss' });
  });

  it('leaves it in its maker\'s own list, with the reason', async () => {
    await decide('t1', 'take-down', { reason: 'Uses a brand' });
    const madeByAnn = async (as) => (await (await gallery.GET(call('/api/templates?action=list&userId=ann', { as }))).json()).templates;
    expect(await madeByAnn('ann')).toMatchObject([{ id: 't1', isActive: false, reviewNotes: 'Uses a brand' }]);
    expect(await madeByAnn('bob')).toEqual([]);
  });

  it('needs a reason to take one down', async () => {
    expect((await decide('t1', 'take-down', { reason: '  ' })).status).toBe(400);
    expect(await inGallery()).toEqual(['t1']);
  });

  it('puts it back when it is approved', async () => {
    await decide('t1', 'take-down', { reason: 'Too big' });
    await decide('t1', 'approve');
    expect(await inGallery()).toEqual(['t1']);
    expect(db.read('pageTemplates/t1').reviewNotes).toBeUndefined();
  });

  it('never shows other people what was said about it', async () => {
    db = createFakeFirestore({ 'pageTemplates/t1': template({ moderationStatus: 'approved', moderatedBy: 'boss', reviewNotes: 'Borderline' }) });
    firebase.adminDb = db;
    expect(JSON.stringify(await byId('t1', 'bob'))).not.toMatch(/Borderline|boss/);
    expect(JSON.stringify(await byId('t1', 'ann'))).toMatch(/Borderline/);
  });

  it('puts featured templates in front of people first', async () => {
    seed({ 'pageTemplates/popular': template({ downloadCount: 500, usageCount: 500, averageRating: 5 }), 'pageTemplates/pick': template({ downloadCount: 0, usageCount: 0, averageRating: 0 }) });
    const first = async () => (await (await suggestions.GET(call('/api/recommendations', { as: 'ann' }))).json()).recommendations[0];
    expect((await first()).id).toBe('popular');
    await decide('pick', 'feature');
    expect(await first()).toMatchObject({ id: 'pick', recommendationReason: 'Picked by our team' });
    await decide('pick', 'unfeature');
    expect((await first()).id).toBe('popular');
  });

  it('will not feature one that has been taken down', async () => {
    await decide('t1', 'feature');
    await decide('t1', 'take-down', { reason: 'Too big' });
    expect(db.read('pageTemplates/t1').isFeatured).toBe(false);
    expect((await decide('t1', 'feature')).status).toBe(400);
  });

  it('writes nothing else that the browser sends', async () => {
    await decide('t1', 'approve', { data: { createdBy: 'boss', price: 0 }, createdBy: 'boss' });
    expect(db.read('pageTemplates/t1').createdBy).toBe('ann');
  });

  it('refuses decisions it does not know, and templates that are not there', async () => {
    expect((await decide('t1', 'explode')).status).toBe(400);
    expect((await decide('gone', 'approve')).status).toBe(404);
    expect((await decide('t1/versions/v1', 'approve')).status).toBe(400);
  });
});

it('deletes a template and its older versions', async () => {
  seed({ 'pageTemplates/t1': template(), 'pageTemplates/t1/versions/v1': { version: '1.0.0' } });
  expect((await send('DELETE', { query: 'templateId=t1' })).status).toBe(200);
  expect(db.read('pageTemplates/t1')).toBeUndefined();
  expect(db.read('pageTemplates/t1/versions/v1')).toBeUndefined();
  expect((await send('DELETE', { query: 'templateId=t1' })).status).toBe(404);
});
