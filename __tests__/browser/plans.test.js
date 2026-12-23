const { PRICING_PLANS } = require('@/lib/plans');
const { TIER_LIMITS } = require('@/lib/subscriptions');

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));

const plan = (id) => PRICING_PLANS.find((each) => each.id === id);
const says = (id) => plan(id).features.join('\n');

test('every plan names the sites it comes with, and accounts really get at least that many', () => {
  for (const { id, maxSites } of PRICING_PLANS) {
    expect(says(id)).toContain(`${maxSites} site`);
    const allowed = TIER_LIMITS[id].maxSites;
    expect(allowed === -1 || allowed >= maxSites).toBe(true);
  }
});

test('the free plan does not promise what only paid plans get', () => {
  expect(says('free')).not.toMatch(/own domain|AI/);
  expect(says('free')).toContain(`${TIER_LIMITS.free.maxImages} pictures`);
  expect(says('pro')).toMatch(/own domain/i);
});

test('no plan sells something that does not exist', () => {
  expect(PRICING_PLANS.map(({ id }) => says(id)).join('\n')).not.toMatch(/API access|white.label|premium|advanced|branding/i);
});
