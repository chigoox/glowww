import { createFakeFirestore } from '../support/fakeFirestore';
import { call, createFakeAuth } from '../support/http';

jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null, adminAuth: null }));

const firebase = require('@/lib/firebaseAdmin');
const { readJson, requireAdmin, requireSiteOwner, requireUser } = require('@/lib/routeGuard');

beforeEach(() => {
  firebase.adminAuth = createFakeAuth({ boss: { admin: true } });
  firebase.adminDb = createFakeFirestore({
    'users/ann': { username: 'ann' },
    'users/staff': { tier: 'admin' },
    'users/ann/sites/site-1': { name: 'Ann Cuts' }
  });
});

const refusal = async ({ response }) => ({ status: response.status, ...(await response.json()) });

describe('requireUser', () => {
  it('refuses a request with no login token', async () => {
    expect(await refusal(await requireUser(call('/api/x')))).toMatchObject({ status: 401, ok: false, code: 'AUTH_REQUIRED' });
  });

  it('refuses a token that does not verify', async () => {
    const request = call('/api/x', { headers: { authorization: 'Bearer forged' } });
    expect(await refusal(await requireUser(request))).toMatchObject({ status: 401, code: 'AUTH_INVALID' });
  });

  it('returns the person the token belongs to', async () => {
    const { user, response } = await requireUser(call('/api/x', { as: 'ann' }));
    expect(response).toBeUndefined();
    expect(user).toMatchObject({ uid: 'ann', email: 'ann@example.test', emailVerified: true });
  });

  it('refuses a request that names somebody else', async () => {
    expect(await refusal(await requireUser(call('/api/x', { as: 'ann' }), 'bob'))).toMatchObject({ status: 403 });
  });

  it('accepts a request that names the same person', async () => {
    expect((await requireUser(call('/api/x', { as: 'ann' }), 'ann')).user.uid).toBe('ann');
  });

  it('puts the reason in `error` as text, which is what the browser helpers show', async () => {
    expect(typeof (await refusal(await requireUser(call('/api/x')))).error).toBe('string');
  });

  it('says the service is unavailable when login checking is not configured', async () => {
    firebase.adminAuth = null;
    expect(await refusal(await requireUser(call('/api/x', { as: 'ann' })))).toMatchObject({ status: 503 });
  });
});

describe('requireAdmin', () => {
  it('refuses an ordinary user', async () => {
    expect(await refusal(await requireAdmin(call('/api/x', { as: 'ann' })))).toMatchObject({ status: 403 });
  });

  it('refuses a request with no login token', async () => {
    expect(await refusal(await requireAdmin(call('/api/x')))).toMatchObject({ status: 401 });
  });

  it.each(['boss', 'staff'])('accepts an admin (%s)', async (uid) => {
    expect((await requireAdmin(call('/api/x', { as: uid }))).user.uid).toBe(uid);
  });
});

describe('requireSiteOwner', () => {
  it('returns the site to its owner', async () => {
    const { user, site } = await requireSiteOwner(call('/api/x', { as: 'ann' }), 'site-1');
    expect(user.uid).toBe('ann');
    expect(site).toMatchObject({ id: 'site-1', name: 'Ann Cuts' });
  });

  it("refuses somebody else's site", async () => {
    expect(await refusal(await requireSiteOwner(call('/api/x', { as: 'bob' }), 'site-1'))).toMatchObject({ status: 403 });
  });

  it('asks for a site id when there is none', async () => {
    expect(await refusal(await requireSiteOwner(call('/api/x', { as: 'ann' }), null))).toMatchObject({ status: 400 });
  });

  it('asks for a login before anything else', async () => {
    expect(await refusal(await requireSiteOwner(call('/api/x'), null))).toMatchObject({ status: 401 });
  });

  it.each(['a/b', '../bob', 42, { id: 'site-1' }])('refuses a malformed site id (%p)', async (siteId) => {
    expect(await refusal(await requireSiteOwner(call('/api/x', { as: 'ann' }), siteId))).toMatchObject({ status: 400 });
  });
});

describe('readJson', () => {
  it('reads a JSON object', async () => {
    expect(await readJson(call('/api/x', { method: 'POST', body: { a: 1 } }))).toEqual({ a: 1 });
  });

  it.each(['not json', '[1]', 'null', '"text"'])('treats %s as an empty object', async (body) => {
    expect(await readJson(call('/api/x', { method: 'POST', body }))).toEqual({});
  });
});
