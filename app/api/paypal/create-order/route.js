import { refuse } from '@/lib/routeGuard';

// PayPal checkout isn't built yet. Until PayPal itself confirms a payment, no
// order may be opened or marked as paid here.
export function POST() {
  return refuse('PAYPAL_UNAVAILABLE', 'PayPal checkout is not available yet');
}
