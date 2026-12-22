// The Stripe page an order is paid on.
import { stripeClient } from '@/lib/billing';

export const accountOptions = (paymentAccount) => (paymentAccount ? { stripeAccount: paymentAccount } : undefined);

// Closes the page so the order can't be paid on it later. False when Stripe
// won't, which means it has been paid or is being paid right now.
export async function closePaymentPage({ checkoutSessionId, paymentAccount }) {
  if (!checkoutSessionId) return true;
  const { sessions } = stripeClient().checkout;
  try {
    await sessions.expire(checkoutSessionId, {}, accountOptions(paymentAccount));
    return true;
  } catch (error) {
    const { status } = await sessions.retrieve(checkoutSessionId, {}, accountOptions(paymentAccount));
    if (status === 'open') throw error;
    return status === 'expired';
  }
}
