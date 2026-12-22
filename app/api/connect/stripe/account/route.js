export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import Stripe from 'stripe';
import { adminDb } from '@/lib/firebaseAdmin';
import { requireAuth } from '@/lib/apiAuth';
import { isDocId, refuse } from '@/lib/routeGuard';

// The ways to pay a seller has left on for one of their published sites. PayPal
// stays off everywhere until its checkout is built (api/paypal/create-order).
async function acceptedAt(sellerId, siteId, connected) {
  const site = connected && (await adminDb.collection('users').doc(sellerId).collection('sites').doc(siteId).get()).data();
  return { stripe: !!site?.isPublished && site.paymentProviders?.stripe !== false, paypal: false };
}

// Public: a shopper's cart asks whether a seller can take payments, and with a
// siteId which ways to pay to show. Only the seller sees the account itself.
export async function GET(request) {
  try {
    const { userId, siteId } = Object.fromEntries(new URL(request.url).searchParams);
    if (!isDocId(userId)) return refuse('BAD_REQUEST', 'Missing userId');

    const doc = await adminDb.collection('stripe_connect').doc(userId).get();
    const offer = isDocId(siteId) ? { accepts: await acceptedAt(userId, siteId, doc.exists) } : {};
    if (!doc.exists) return Response.json({ connected: false, ...offer });

    const { user } = await requireAuth(request);
    if (user?.uid !== userId) return Response.json({ connected: true, ...offer });

    const { accountId } = doc.data();
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const account = await stripe.accounts.retrieve(accountId);

    return Response.json({
      connected: true,
      ...offer,
      accountId,
      charges_enabled: account.charges_enabled,
      payouts_enabled: account.payouts_enabled,
      details_submitted: account.details_submitted,
      email: account.email || null,
      business_profile: account.business_profile || null
    });
  } catch (e) {
    console.error('stripe account lookup error', e);
    return Response.json({ error: 'Could not look up the payout account' }, { status: 500 });
  }
}
