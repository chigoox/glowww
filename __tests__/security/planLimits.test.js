const mockUsers = {};
jest.mock('@/lib/firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  doc: (_db, _users, id) => id,
  getDoc: async (id) => ({ exists: () => id in mockUsers, data: () => mockUsers[id] }),
  setDoc: async () => {}, updateDoc: async () => {}, increment: (n) => n, serverTimestamp: () => 0,
}));

const { getUserSubscription } = require('@/lib/subscriptions');

const planOf = (subscriptionTier) => {
  mockUsers.ann = { subscriptionTier, usage: {} };
  return getUserSubscription('ann');
};

beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => jest.restoreAllMocks());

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
