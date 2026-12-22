// Whose Stripe customer is it? Records under users/{uid} can be edited by the
// person themselves, so an id stored there is a hint: Stripe has the last word.
import Stripe from 'stripe';
import { adminDb } from '@/lib/firebaseAdmin';

export const stripeClient = () => new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' });

function ownsCustomer(user, customer) {
  if (customer.deleted) return false;
  if (customer.metadata?.userId) return customer.metadata.userId === user.uid;
  return Boolean(user.emailVerified && user.email && customer.email?.toLowerCase() === user.email.toLowerCase());
}

const unlessMissing = (error) => {
  if (error.code === 'resource_missing') return null;
  throw error;
};

export async function findCustomer(stripe, user) {
  const snap = await adminDb.collection('users').doc(user.uid).get();
  const data = snap.exists ? snap.data() : {};
  const storedId = data.stripe?.customerId || data.stripeCustomerId;
  if (typeof storedId === 'string') {
    const customer = await stripe.customers.retrieve(storedId).catch(unlessMissing);
    if (customer && ownsCustomer(user, customer)) return customer;
  }
  if (!user.email) return null;
  const { data: matches } = await stripe.customers.list({ email: user.email, limit: 10 });
  return matches.find((customer) => ownsCustomer(user, customer)) || null;
}

export const createCustomer = (stripe, user) => stripe.customers.create({
  ...(user.email ? { email: user.email } : {}),
  metadata: { userId: user.uid }
});

export async function currentSubscription(stripe, customer) {
  const { data } = await stripe.subscriptions.list({ customer: customer.id, status: 'all' });
  return data.find((s) => ['active', 'trialing', 'past_due', 'unpaid'].includes(s.status)) || null;
}
