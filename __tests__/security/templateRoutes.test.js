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
  const recommendations = require('@/app/api/recommendations/route');
  const { POST: track } = require('@/app/api/analytics/track/route');

  const template = (name, more) => ({ name, description: '', tags: [], category: 'other', isActive: true, isListed: true, createdBy: 'ann', createdAt: Timestamp.now(), ...more });
  const suggested = async (as, query = '') => (await (await recommendations.GET(call(`/api/recommendations${query}`, { as }))).json()).recommendations;
  const visit = (as, body) => track(call('/api/analytics/track', { method: 'POST', as, body }));

  beforeEach(async () => {
    await db.doc('pageTemplates/fade').set(template('Fade', { category: 'barber', tags: ['Dark'] }));
    await db.doc('pageTemplates/yoga').set(template('Yoga', { category: 'fitness', downloadCount: 40 }));
    await db.doc('pageTemplates/hidden').set(template('Hidden', { category: 'barber', isListed: false }));
  });

  it('starts with what is popular', async () => {
    const [first] = await suggested('bob');
    expect(first).toMatchObject({ id: 'yoga', recommendationType: 'trending' });
  });

  it('then follows what someone looks at', async () => {
    await visit('bob', { type: 'view', templateId: 'x', category: 'barber', tags: ['dark'] });
    const [first] = await suggested('bob');
    expect(first).toMatchObject({ id: 'fade', recommendationType: 'category', recommendationReason: 'Based on your interest in barber' });
    expect((await suggested('ann'))[0].id).toBe('yoga');
  });

  it('never suggests a private template, or shows an email address', async () => {
    await visit('bob', { type: 'view', category: 'barber' });
    const found = await suggested('bob');
    expect(found.map((t) => t.id).sort()).toEqual(['fade', 't1', 'yoga']);
    expect(JSON.stringify(found)).not.toContain('@');
  });

  it('gives as many as asked for', async () => {
    expect(await suggested('bob', '?limit=1')).toHaveLength(1);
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
