const { describeUser, keepSame } = require('@/lib/signedInUser');

class Login { constructor() { this.uid = 'ann'; this.email = 'ann@example.test'; } async getIdToken() { return 'token'; } }

it('adds the account to the login', () => {
  expect(describeUser(new Login(), { username: 'ann', fullName: 'Ann', subscriptionTier: 'pro', subscription: { plan: 'free', status: 'past_due' } })).toMatchObject({
    uid: 'ann', email: 'ann@example.test', username: 'ann', fullName: 'Ann', subscriptionTier: 'pro', isAdmin: false,
    subscription: { plan: 'pro', tier: 'pro', status: 'past_due' }
  });
});

it('keeps the login usable for asking our server', async () => {
  expect(await describeUser(new Login(), {}).getIdToken()).toBe('token');
});

it('knows an admin by any of the names the account may use', () => {
  for (const account of [{ tier: 'admin' }, { subscriptionTier: 'admin' }, { subscription: { plan: 'admin' } }, { isAdmin: true, subscriptionTier: 'pro' }]) {
    expect(describeUser(new Login(), account).isAdmin).toBe(true);
  }
});

it('treats a login with no account yet as a free one', () => {
  expect(describeUser(new Login(), null)).toMatchObject({ uid: 'ann', subscriptionTier: 'free', isAdmin: false, subscription: { status: 'active' } });
});

it('keeps the same person object when nothing they show has changed', () => {
  // Screens reload their page when this object changes, which would drop unsaved edits.
  const before = describeUser(new Login(), { username: 'ann', usage: { storageUsed: 1 }, editorSettings: {} });
  expect(keepSame(before, describeUser(new Login(), { username: 'ann', usage: { storageUsed: 2 }, editorSettings: { grid: true } }))).toBe(before);
  const renamed = describeUser(new Login(), { username: 'annie' });
  expect(keepSame(before, renamed)).toBe(renamed);
  const other = describeUser(Object.assign(new Login(), { uid: 'bob' }), { username: 'ann' });
  expect(keepSame(before, other)).toBe(other);
  expect(keepSame(before, null)).toBe(null);
  expect(keepSame(null, before)).toBe(before);
});
