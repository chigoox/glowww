export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import Stripe from 'stripe';
import { adminDb } from '@/lib/firebaseAdmin';
import { requireAuth } from '@/lib/apiAuth';
import { isDocId, refuse } from '@/lib/routeGuard';

// Public: a shopper's cart asks whether a seller can take payments, and gets a
// yes or no. Only the seller sees the account itself.
export async function GET(request) {
  try {
    const userId = new URL(request.url).searchParams.get('userId');
    if (!isDocId(userId)) return refuse('BAD_REQUEST', 'Missing userId');

    const doc = await adminDb.collection('stripe_connect').doc(userId).get();
    if (!doc.exists) return Response.json({ connected: false });

    const { user } = await requireAuth(request);
    if (user?.uid !== userId) return Response.json({ connected: true });

    const { accountId } = doc.data();
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const account = await stripe.accounts.retrieve(accountId);

    return Response.json({
      connected: true,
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
