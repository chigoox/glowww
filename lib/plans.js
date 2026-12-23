// What ED5 Site Studio sells. Shared by the pricing screens and the billing routes.
// List only what a plan really has: the limits live in lib/subscriptions.js and lib/email/quotas.js.
// Prices are charged from Stripe when a price id is set, otherwise from `price`.
export const PRICING_PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    maxSites: 1,
    features: [
      '1 site with unlimited pages',
      'Every look and every free template',
      'A free web address',
      'A contact form, with messages in your inbox',
      '20 pictures in your media library',
      '50 emails a day to your customers'
    ]
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 9.99,
    // Stripe Price ID (set via env). If missing, we will use dynamic price_data.
    priceId: process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO || null,
    maxSites: 5,
    features: [
      '5 sites with unlimited pages',
      'Your own domain',
      'An AI writer for your page',
      'Unlimited pictures and videos, up to 10 GB',
      '1,000 emails a day to your customers',
      'Priority support'
    ]
  },
  {
    id: 'business',
    name: 'Business',
    price: 19.99,
    // Stripe Price ID (set via env). If missing, we will use dynamic price_data.
    priceId: process.env.NEXT_PUBLIC_STRIPE_PRICE_BUSINESS || null,
    maxSites: 25,
    features: [
      '25 sites with unlimited pages',
      'Everything in Pro',
      '5,000 emails a day to your customers',
      'Dedicated support'
    ]
  }
];

const PAID = ['active', 'trialing', 'past_due'];

export const paidPlan = (id) => PRICING_PLANS.find((plan) => plan.id === id && plan.price > 0) || null;

export const planForPrice = (priceId) => (priceId && PRICING_PLANS.find((plan) => plan.priceId === priceId)) || null;

// The plan a Stripe subscription pays for right now. The price wins over the
// note left at checkout, because people can change plan in Stripe's portal.
export function planOfSubscription(subscription) {
  if (!PAID.includes(subscription.status)) return 'free';
  const plan = planForPrice(subscription.items?.data?.[0]?.price?.id) || paidPlan(subscription.metadata?.plan);
  return plan ? plan.id : 'pro';
}
