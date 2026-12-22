jest.mock('@/lib/firebaseAdmin', () => ({ adminDb: null }));

const firebase = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { getUserSubscription } = require('@/lib/subscriptions');

const planOf = (subscriptionTier) => {
  firebase.adminDb = createFakeFirestore({ 'users/ann': { subscriptionTier, usage: {} } });
  return getUserSubscription('ann');
};

it('gives a Business customer at least everything Pro has', async () => {
  const [pro, business] = [await planOf('pro'), await planOf('business')];
  expect(business.tier).toBe('business');
  expect(business.limits).toEqual(pro.limits);
});

it('gives free limits, not a crash, for a plan it does not know', async () => {
  const [free, unknown] = [await planOf('free'), await planOf('platinum')];
  expect(unknown.limits).toEqual(free.limits);
  expect(unknown.features.customDomains).toBe(false);
});
