export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { createCustomer, currentSubscription, findCustomer, stripeClient } from '@/lib/billing';
import { paidPlan } from '@/lib/plans';
import { localPath, withQuery } from '@/lib/returnPath';
import { readJson, requireUser } from '@/lib/routeGuard';

// Body: { planId, returnUrl }. The price always comes from lib/plans.js.
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const { planId, returnUrl } = await readJson(request);
  const plan = paidPlan(planId);
  if (!plan) return Response.json({ error: 'Choose a plan' }, { status: 400 });
  if (!process.env.STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe not configured' }, { status: 500 });

  try {
    const stripe = stripeClient();
    const { origin } = new URL(request.url);
    const returnPath = localPath(returnUrl, origin);
    const customer = await findCustomer(stripe, user) || await createCustomer(stripe, user);

    // Already paying: change the plan they have rather than sell a second one.
    if (await currentSubscription(stripe, customer)) {
      const session = await stripe.billingPortal.sessions.create({ customer: customer.id, return_url: `${origin}${returnPath}` });
      return Response.json({ sessionUrl: session.url });
    }

    const metadata = { userId: user.uid, plan: plan.id };
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customer.id,
      line_items: [plan.priceId
        ? { price: plan.priceId, quantity: 1 }
        : {
          price_data: {
            currency: 'usd',
            product_data: { name: plan.name },
            unit_amount: Math.round(plan.price * 100),
            recurring: { interval: 'month' }
          },
          quantity: 1
        }],
      success_url: `${origin}${withQuery(returnPath, { plan: 'success' })}`,
      cancel_url: `${origin}${returnPath}`,
      allow_promotion_codes: true,
      metadata,
      subscription_data: { metadata }
    });
    return Response.json({ sessionUrl: session.url });
  } catch (error) {
    console.error('create-checkout-session error:', error);
    return Response.json({ error: 'Failed to create checkout session' }, { status: 500 });
  }
}
