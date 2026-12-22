jest.mock('@/lib/firebase', () => ({ db: {} }));

const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { SubscriptionBadge, StorageUsageCard } = require('@/app/Components/utils/subscription/SubscriptionComponents');
const { TIER_LIMITS } = require('@/lib/subscriptions');

const badge = (tier) => renderToStaticMarkup(React.createElement(SubscriptionBadge, { tier }));

it.each([['free', 'FREE'], ['pro', 'PRO'], ['business', 'BUSINESS'], ['admin', 'ADMIN']])('labels the %s plan %s', (tier, label) => {
  expect(badge(tier)).toContain(`>${label}<`);
});

it('asks only people on the free plan to upgrade', () => {
  const card = (tier) => renderToStaticMarkup(React.createElement(StorageUsageCard, {
    subscription: { tier, limits: TIER_LIMITS[tier], usage: { storageUsed: TIER_LIMITS[tier].maxStorage, imageCount: 0, videoCount: 0 } },
    onUpgrade: () => {},
  }));
  expect(card('free')).toMatch(/upgrade/i);
  expect(card('business')).not.toMatch(/upgrade/i);
});
