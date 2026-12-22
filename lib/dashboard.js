// The dashboard's decisions, kept apart from its screens.
import { PRICING_PLANS } from '@/lib/plans';
import { planOf } from '@/lib/subscriptions';

export const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'sites', label: 'Sites' },
  { key: 'templates', label: 'Templates' },
  { key: 'analytics', label: 'Analytics' },
  { key: 'emails', label: 'Emails' },
  { key: 'payments', label: 'Payments' },
  { key: 'ecommerce', label: 'Shop' }
];

// Stripe and PayPal send people back with ?connect=…, and not always with a tab.
export function openingTab(search) {
  const params = new URLSearchParams(search);
  if (params.has('connect')) return 'payments';
  return TABS.find(({ key }) => key === params.get('tab'))?.key || 'overview';
}

// What to say to somebody who has just come back from paying or connecting.
export function arrivalNotice(search) {
  const params = new URLSearchParams(search);
  if (params.get('plan') === 'success') {
    return { type: 'success', text: 'Thanks, your payment went through. Your new plan shows here within a minute.' };
  }
  const [, service, result] = /^(stripe|paypal)_(success|error)$/.exec(params.get('connect') || '') || [];
  if (!service) return null;
  const name = service === 'stripe' ? 'Stripe' : 'PayPal';
  if (result === 'success') return { type: 'success', text: `${name} is connected` };
  switch (params.get('reason')) {
    case 'access_denied': return { type: 'info', text: `${name} was not connected because the request was cancelled.` };
    case 'expired': return { type: 'error', text: `That took too long, so ${name} was not connected. Try again.` };
    default: return { type: 'error', text: `${name} could not be connected. Try again.` };
  }
}

export function planFor(account) {
  const { tier, limits } = planOf(account || {});
  const name = tier === 'admin' ? 'Admin' : PRICING_PLANS.find(({ id }) => id === tier)?.name || 'Free';
  return { id: tier, name, maxSites: limits.maxSites };
}

const ORDER_STATUS = {
  pending_payment: 'Waiting for payment',
  expired: 'Not paid',
  paid: 'Paid',
  fulfilled: 'Shipped',
  refunded: 'Refunded'
};

export function orderStatus(status) {
  if (Object.hasOwn(ORDER_STATUS, status)) return ORDER_STATUS[status];
  const words = String(status || 'unknown').replaceAll('_', ' ');
  return words[0].toUpperCase() + words.slice(1);
}
