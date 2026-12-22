// An admin moving somebody to another plan.
import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const { POST } = require('@/app/api/admin/platform/users/update-tier/route');
const users = require('@/app/api/admin/platform/users/route');
const { isAdminUser } = require('@/lib/routeGuard');
const { requireAuth } = require('@/lib/apiAuth');
const { planOf } = require('@/lib/subscriptions');

let db;
const seed = (people, claims = {}) => {
  db = createFakeFirestore({ 'users/boss': { tier: 'admin' }, ...people });
  firebase.adminDb = db;
  firebase.adminAuth = createFakeAuth(claims);
};
const change = async (userId, newTier, as = 'boss') => {
  const response = await POST(call('/api/admin/platform/users/update-tier', { method: 'POST', as, body: { userId, newTier } }));
  return { status: response.status, ...(await response.json()) };
};
const isAdmin = async (uid) => isAdminUser((await requireAuth(call('/', { as: uid }))).user);

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

it.each(['free', 'pro', 'business', 'admin'])('moves someone to %s', async (plan) => {
  seed({ 'users/ann': { tier: 'free', subscriptionTier: 'free', subscription: { plan: 'free', renews: 'monthly' } } });
  expect(await change('ann', plan)).toMatchObject({ status: 200, ok: true });
  expect(planOf(db.read('users/ann')).tier).toBe(plan);
  expect(db.read('users/ann').subscription.renews).toBe('monthly');
  expect(await isAdmin('ann')).toBe(plan === 'admin');
});

it('takes every kind of admin right away with the plan, and leaves other rights alone', async () => {
  seed(
    { 'users/eve': { tier: 'admin', isAdmin: true } },
    { eve: { admin: true, platformAdmin: true, isAdmin: true, role: 'admin', roles: ['admin', 'editor'], seller: true } }
  );
  await change('eve', 'pro');
  expect(await isAdmin('eve')).toBe(false);
  expect((await requireAuth(call('/', { as: 'eve' }))).user.roles.sort()).toEqual(['editor', 'seller']);
});

it('changes nothing when their sign-in cannot be updated', async () => {
  seed({ 'users/eve': { tier: 'admin' } });
  firebase.adminAuth.setCustomUserClaims = async () => { throw new Error('secret detail'); };
  const answer = await change('eve', 'free');
  expect(answer).toMatchObject({ status: 500, ok: false });
  expect(JSON.stringify(answer)).not.toContain('secret detail');
  expect(db.read('users/eve').tier).toBe('admin');
});

it('still works for an account whose sign-in has been removed', async () => {
  seed({ 'users/old': { tier: 'admin' } });
  firebase.adminAuth.getUser = async () => { throw Object.assign(new Error('gone'), { code: 'auth/user-not-found' }); };
  expect((await change('old', 'free')).status).toBe(200);
  expect(db.read('users/old').tier).toBe('free');
});

it('will not let an admin shut themselves out', async () => {
  seed({});
  expect(await change('boss', 'free')).toMatchObject({ status: 403, ok: false });
  expect(db.read('users/boss').tier).toBe('admin');
});

it('refuses plans and people that do not exist', async () => {
  seed({ 'users/ann': { tier: 'free' } });
  expect((await change('ann', 'platinum')).status).toBe(400);
  expect((await change('ann/sites/s1', 'pro')).status).toBe(400);
  expect((await change('gone', 'pro')).status).toBe(404);
  expect((await change('ann', 'admin', 'ann')).status).toBe(403);
});

it('lists the plan each person really has', async () => {
  seed({ 'users/ann': { tier: 'free', subscriptionTier: 'pro' }, 'users/eve': { tier: 'pro', subscription: { plan: 'admin' } } });
  const { users: list } = await (await users.GET(call('/api/admin/platform/users', { as: 'boss' }))).json();
  expect(Object.fromEntries(list.map((u) => [u.uid, u.tier]))).toEqual({ boss: 'admin', ann: 'pro', eve: 'admin' });
});
