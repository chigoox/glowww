export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import Stripe from 'stripe';
import { adminDb } from '@/lib/firebaseAdmin';
import { refuse, requireUser } from '@/lib/routeGuard';

const MOST = 10000;
const SALES = ['charge', 'payment'];
const REFUNDS = ['refund', 'refund_failure', 'payment_refund', 'payment_failure_refund'];
// Money moving between the seller's own pockets is neither earned nor lost.
const OWN_MONEY = /^(payout|topup|reserve|payment_network_reserve)/;

// Totals per currency, in its smallest unit.
const add = (totals, { currency }, amount) => {
  const code = currency.toUpperCase();
  totals[code] = (totals[code] || 0) + amount;
};

// What a seller earned in the last 7, 30 or 90 days, from their own Stripe account.
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, response } = await requireUser(request, searchParams.get('userId'));
    if (response) return response;

    const connection = (await adminDb.collection('stripe_connect').doc(user.uid).get()).data();
    if (!connection) return Response.json({ connected: false });

    const asked = Number(searchParams.get('days'));
    const days = [7, 30, 90].includes(asked) ? asked : 30;
    const stripe = new Stripe(connection.access_token || process.env.STRIPE_SECRET_KEY);
    const movements = await stripe.balanceTransactions.list(
      { created: { gte: Math.floor(Date.now() / 1000) - days * 24 * 60 * 60 }, limit: 100 },
      connection.access_token ? undefined : { stripeAccount: connection.accountId }
    ).autoPagingToArray({ limit: MOST });

    const [sales, refunds, earned, payouts] = [{}, {}, {}, {}];
    for (const move of movements) {
      if (SALES.includes(move.type)) add(sales, move, move.amount);
      if (REFUNDS.includes(move.type)) add(refunds, move, -move.amount);
      if (move.type.startsWith('payout')) add(payouts, move, -move.amount);
      if (!OWN_MONEY.test(move.type)) add(earned, move, move.net);
    }
    return Response.json({ connected: true, days, sales, refunds, earned, payouts, partial: movements.length === MOST });
  } catch (error) {
    console.error('Could not read a seller\'s earnings', error);
    return refuse('STRIPE_UNAVAILABLE', 'Stripe did not answer. Try again in a minute.');
  }
}
