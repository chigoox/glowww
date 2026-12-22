// What ED5 Site Studio sells. Shared by the pricing screens and the billing routes.
// Prices are charged from Stripe when a price id is set, otherwise from `price`.
import { brand } from './brand.js';

export const PRICING_PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    maxSites: 1,
    features: [
      '1 site',
      'Unlimited pages',
      'Basic templates',
      'Free web address on our domain',
      'Basic support'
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
      '5 sites',
      'Unlimited pages',
      'Premium templates',
      'Custom domain support',
      'Advanced analytics',
      'Priority support',
      `No ${brand.name} branding`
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
      '25 sites',
      'Unlimited pages',
      'All premium features',
      'White-label solution',
      'Advanced e-commerce',
      'API access',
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
