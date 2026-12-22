export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { currentSubscription, findCustomer, stripeClient } from '@/lib/billing';
import { planOfSubscription } from '@/lib/plans';
import { requireUser } from '@/lib/routeGuard';

export async function GET(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  if (!process.env.STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe not configured' }, { status: 500 });

  try {
    const stripe = stripeClient();
    const customer = await findCustomer(stripe, user);
    const subscription = customer && await currentSubscription(stripe, customer);
    if (!subscription) return Response.json({ data: { status: 'none' } });
    return Response.json({
      data: {
        id: subscription.id,
        status: subscription.status,
        plan: planOfSubscription(subscription),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        currentPeriodEnd: subscription.current_period_end
      }
    });
  } catch (error) {
    console.error('subscription status error:', error);
    return Response.json({ error: 'Failed to fetch subscription' }, { status: 500 });
  }
}
