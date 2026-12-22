export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { findCustomer, stripeClient } from '@/lib/billing';
import { localPath } from '@/lib/returnPath';
import { readJson, requireUser } from '@/lib/routeGuard';

// Stripe's own page for changing card, plan or cancelling.
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const { returnUrl } = await readJson(request);
  if (!process.env.STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe not configured' }, { status: 500 });

  try {
    const stripe = stripeClient();
    const customer = await findCustomer(stripe, user);
    if (!customer) return Response.json({ error: 'You have no billing account yet' }, { status: 404 });
    const { origin } = new URL(request.url);
    const session = await stripe.billingPortal.sessions.create({
      customer: customer.id,
      return_url: `${origin}${localPath(returnUrl, origin)}`
    });
    return Response.json({ sessionUrl: session.url });
  } catch (error) {
    console.error('create-portal-session error:', error);
    return Response.json({ error: 'Failed to create portal session' }, { status: 500 });
  }
}
