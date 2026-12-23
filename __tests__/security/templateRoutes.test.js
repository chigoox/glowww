import { Timestamp } from 'firebase-admin/firestore';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { call, createFakeAuth } = require('../support/http');
const templates = require('@/app/api/templates/route');
const gallery = require('@/app/api/collections/[id]/route');
const userSites = require('@/app/api/user/sites/route');

let db;
beforeEach(() => {
  db = createFakeFirestore({
    'users/root': { tier: 'admin' },
    'users/ann/sites/s1': { name: 'Ann' },
    'pageTemplates/t1': { name: 'Barber', description: 'd', tags: [], isActive: true, isListed: true, createdBy: 'ann', creatorDisplayName: 'ann@example.test', price: 0, createdAt: Timestamp.now() },
    'pageTemplates/t2': { name: 'Draft', description: 'd', tags: [], isActive: true, isListed: false, createdBy: 'ann', creatorDisplayName: 'Ann B', price: 0, createdAt: Timestamp.now() },
    'templateCollections/c1': { name: 'Shops', templateIds: ['t1', 't2', 'gone'] },
  });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth({});
});

const change = (as, body) => templates.PUT(call('/api/templates?action=update', { method: 'PUT', as, body }));
const list = async (as, query = '') => (await (await templates.GET(call(`/api/templates?action=list${query}`, { as }))).json()).templates;

it('lets only its maker or an admin change a template', async () => {
  expect((await change('bob', { templateId: 't1', price: 900 })).status).toBe(403);
  expect(db.read('pageTemplates/t1').price).toBe(0);
  expect((await change('ann', { templateId: 't1', price: 5 })).status).toBe(200);
  expect((await change('root', { templateId: 't1', price: 6 })).status).toBe(200);
  expect(db.read('pageTemplates/t1').price).toBe(6);
});

it('says when the template to change does not exist', async () => {
  expect((await change('ann', { templateId: 'gone' })).status).toBe(404);
});

it('shows private templates only to their maker', async () => {
  expect((await list()).map((t) => t.id)).toEqual(['t1']);
  expect((await list('bob', '&userId=ann')).map((t) => t.id)).toEqual(['t1']);
  expect((await list('ann', '&userId=ann')).map((t) => t.id).sort()).toEqual(['t1', 't2']);
});

it('keeps what is on a priced template from everyone but its maker', async () => {
  await db.doc('pageTemplates/t1').update({ price: 5, jsonData: '{"ROOT":{}}' });
  expect((await list('bob'))[0].jsonData).toBeUndefined();
  expect((await list('ann')).find(({ id }) => id === 't1').jsonData).toBe('{"ROOT":{}}');
});

it('leaves priced templates out of the ones the page writer learns from', async () => {
  const good = { jsonData: '{"ROOT":{}}', averageRating: 4.8, qualityScore: { isQualityForAI: true, totalRatings: 50 } };
  await db.doc('pageTemplates/t1').update({ ...good, price: 5 });
  await db.doc('pageTemplates/t3').set({ ...db.read('pageTemplates/t1'), price: 0 });
  const { templates: found } = await (await templates.GET(call('/api/templates?action=quality'))).json();
  expect(found.map(({ id }) => id)).toEqual(['t3']);
});

it('never shows a maker\'s email address', async () => {
  expect(JSON.stringify(await list())).not.toContain('@');
});

it('leaves private and missing templates out of a gallery', async () => {
  const response = await gallery.GET(call('/api/collections/c1'), { params: Promise.resolve({ id: 'c1' }) });
  const { collection } = await response.json();
  expect(collection.templates.map((t) => t.id)).toEqual(['t1']);
  expect(JSON.stringify(collection)).not.toContain('@');
});

it('shows a customer their own sites, and an admin anyone\'s', async () => {
  const open = async (as) => (await userSites.GET(call('/api/user/sites?userId=ann', { as }))).status;
  expect([await open('ann'), await open('root'), await open('bob')]).toEqual([200, 200, 403]);
});

describe('finding a template', () => {
  const { POST: track } = require('@/app/api/analytics/track/route');

  const template = (name, more) => ({ name, description: '', tags: [], category: 'other', isActive: true, isListed: true, createdBy: 'ann', createdAt: Timestamp.now(), ...more });
  const visit = (as, body) => track(call('/api/analytics/track', { method: 'POST', as, body }));

  beforeEach(async () => {
    await db.doc('pageTemplates/fade').set(template('Fade', { category: 'barber', tags: ['Dark'] }));
    await db.doc('pageTemplates/yoga').set(template('Yoga', { category: 'fitness', downloadCount: 40 }));
    await db.doc('pageTemplates/hidden').set(template('Hidden', { category: 'barber', isListed: false }));
  });

  it('opens templates by id, without the private ones', async () => {
    const byIds = async (as) => (await (await templates.GET(call('/api/templates?action=by-ids&ids=t2,fade,gone,t1', { as }))).json()).templates.map((t) => t.id);
    expect(await byIds('bob')).toEqual(['fade', 't1']);
    expect(await byIds('ann')).toEqual(['t2', 'fade', 't1']);
  });

  it('counts a look at a gallery', async () => {
    await visit('bob', { type: 'view', collectionId: 'c1' });
    await visit('bob', { type: 'click', collectionId: 'c1' });
    await visit('bob', { type: 'revenue', collectionId: 'c1' });
    expect(db.read('templateCollections/c1')).toMatchObject({ viewCount: 1, analytics: { impressions: 1, clicks: 1 } });
    expect(db.read('templateCollections/c1').analytics.revenue).toBeUndefined();
  });
});
