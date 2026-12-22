import { refuse } from '@/lib/routeGuard';

// What to tell a shop owner when Stripe would not save their product. Stripe's
// own words help only when the product itself is the problem.
export function productNotSaved(error) {
  console.error('[products]', error);
  if (error.type === 'StripeInvalidRequestError') return refuse('BAD_REQUEST', error.message);
  if (error.type?.startsWith('Stripe')) return refuse('STRIPE_UNAVAILABLE', 'Stripe did not answer, so the product was not saved. Try again in a minute.');
  return Response.json({ ok: false, error: 'The product was not saved. Try again.' }, { status: 500 });
}
