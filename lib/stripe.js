import { authFetch } from '@/lib/authFetch';
// Calls the dashboard makes to our Stripe routes.
export { PRICING_PLANS } from './plans';

// Stripe Connect (Standard) helpers
export async function startStripeConnectOnboarding(userId, email, returnUrl) {
  const res = await authFetch('/api/connect/stripe/oauth/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, email, returnUrl })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to start Stripe Connect');
  return data.url;
}

export async function getStripeConnectedAccount(userId) {
  const res = await authFetch(`/api/connect/stripe/account?userId=${encodeURIComponent(userId)}`);
  if (!res.ok) return { connected: false };
  return res.json();
}

export async function disconnectStripeAccount(userId) {
  const res = await authFetch('/api/connect/stripe/disconnect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to disconnect');
  return data;
}

export async function listConnectedCustomers(userId, { email, limit = 25, starting_after } = {}) {
  const params = new URLSearchParams();
  params.set('userId', userId);
  if (email) params.set('email', email);
  if (limit) params.set('limit', String(limit));
  if (starting_after) params.set('starting_after', starting_after);
  const res = await authFetch(`/api/connect/stripe/customers/list?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to list customers');
  return res.json();
}

export async function createConnectedCustomer(userId, { name, email, phone, metadata } = {}) {
  const res = await authFetch('/api/connect/stripe/customers/create', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, name, email, phone, metadata })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Failed to create customer');
  return data;
}

// Get Stripe metrics for connected account
export async function getStripeMetrics(userId, days = 30) {
  const res = await authFetch(`/api/connect/stripe/metrics?userId=${encodeURIComponent(userId)}&days=${days}`);
  if (!res.ok) {
    if (res.status === 404) {
      // Return null if no connected account or metrics
      return null;
    }
    throw new Error('Failed to fetch Stripe metrics');
  }
  return res.json();
}
