export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { stripeClient } from '@/lib/billing';
import { adminDb } from '@/lib/firebaseAdmin';
import { changeOrder } from '@/lib/orders';
import { planOfSubscription } from '@/lib/plans';
import { isDocId } from '@/lib/routeGuard';

// What Stripe tells us. `event.account` is set when it happened inside a
// seller's own Stripe account, where the seller controls every field, so:
//  - nothing from a seller's account can change anybody's plan
//  - an order only listens to the account its checkout was opened on
export async function POST(request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!process.env.STRIPE_SECRET_KEY || !secret) return new Response('Stripe not configured', { status: 500 });

  const stripe = stripeClient();
  let event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), request.headers.get('stripe-signature') || '', secret);
  } catch (error) {
    console.error('Stripe webhook signature refused:', error.message);
    return new Response('Webhook Error', { status: 400 });
  }

  try {
    const object = event.data.object;
    const change = ORDER_EVENTS[event.type];
    if (change && object.metadata?.orderId) await updateOrder(event, change);
    else if (event.type.startsWith('customer.subscription.') && !event.account) await updatePlan(stripe, object);
    return new Response('OK');
  } catch (error) {
    // Stripe sends it again later.
    console.error('Stripe webhook failed:', error);
    return new Response('Handler error', { status: 500 });
  }
}

const NO_CHANGE = {};
const SETTLED = ['paid', 'fulfilled', 'refunded'];

function paid(order, session) {
  // A bank payment finishes later and sends async_payment_succeeded.
  if (session.payment_status === 'unpaid' || SETTLED.includes(order.lifecycleStatus)) return NO_CHANGE;
  return {
    to: 'paid',
    note: 'checkout_paid',
    fields: { paidAt: new Date(), stripe: { checkoutSessionId: session.id, paymentIntent: session.payment_intent || null } }
  };
}

const closed = (order) => (order.lifecycleStatus === 'pending_payment'
  ? { to: 'expired', stock: 'release', note: 'checkout_closed', fields: { expiredAt: new Date() } }
  : NO_CHANGE);

const ORDER_EVENTS = {
  'checkout.session.completed': paid,
  'checkout.session.async_payment_succeeded': paid,
  'checkout.session.async_payment_failed': closed,
  'checkout.session.expired': closed,
  // The shopper can try another card, so the order and its stock stay held.
  'payment_intent.payment_failed': (order) => (order.lifecycleStatus === 'pending_payment'
    ? { note: 'payment_failed', fields: { lastPaymentFailedAt: new Date() } }
    : NO_CHANGE),
  'charge.refunded': (order, charge) => ({
    ...(charge.refunded ? { to: 'refunded', stock: order.lifecycleStatus === 'paid' ? 'release' : undefined } : {}),
    note: 'stripe_refund',
    fields: { refundedAmount: charge.amount_refunded, refundedAt: new Date() }
  })
};

async function updateOrder({ type, account, data: { object } }, change) {
  const { userId, orderId } = object.metadata;
  const { problem } = await changeOrder(userId, orderId, (order) => {
    if ((order.paymentAccount || null) !== (account || null)) {
      console.warn(`Ignored ${type} for order ${orderId}: it came from another Stripe account`);
      return NO_CHANGE;
    }
    return change(order, object);
  });
  if (problem) console.warn(`Ignored ${type} for order ${orderId}: ${problem.message}`);
}

async function updatePlan(stripe, subscription) {
  const userId = subscription.metadata?.userId
    || (await stripe.customers.retrieve(subscription.customer)).metadata?.userId;
  if (!isDocId(userId)) return;
  const userRef = adminDb.collection('users').doc(userId);
  const snap = await userRef.get();
  const isAdmin = snap.exists && snap.data().subscriptionTier === 'admin';
  await userRef.set({
    ...(isAdmin ? {} : { subscriptionTier: planOfSubscription(subscription) }),
    stripe: { customerId: subscription.customer, subscriptionId: subscription.id },
    subscriptionStatus: subscription.status,
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
    currentPeriodEnd: subscription.current_period_end ? new Date(subscription.current_period_end * 1000) : null,
    lastSubscriptionEventAt: new Date()
  }, { merge: true });
}
