export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { adminDb } from '@/lib/firebaseAdmin';
import { stripeClient } from '@/lib/billing';
import { withQuery } from '@/lib/returnPath';
import { isDocId, readJson, refuse, requireUser } from '@/lib/routeGuard';

// Back to the shop page the shopper came from.
function shopPage(request, outcome) {
  const { origin } = new URL(request.url);
  const from = URL.parse(request.headers.get('referer') || '');
  const path = from?.origin === origin ? `${from.pathname}${from.search}` : '/';
  return `${origin}${withQuery(path, { checkout: outcome })}`;
}

// Body: { meta: { orderId } }. Everything charged comes from the saved order.
export async function POST(request) {
  const body = await readJson(request);
  const { user, response } = await requireUser(request);
  if (response) return response;
  const orderId = body.meta?.orderId;
  if (!isDocId(orderId)) return refuse('BAD_REQUEST', 'orderId required');
  if (!process.env.STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe not configured' }, { status: 500 });

  try {
    const orderRef = adminDb.collection('users').doc(user.uid).collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) return Response.json({ error: 'Order not found' }, { status: 404 });
    const order = orderSnap.data();
    if (order.lifecycleStatus !== 'pending_payment') {
      return Response.json({ error: 'This order is no longer waiting for payment' }, { status: 409 });
    }

    const sellerSnap = await adminDb.collection('stripe_connect').doc(order.sellerUserId).get();
    const accountId = sellerSnap.exists ? sellerSnap.data().accountId : null;
    if (!accountId) return Response.json({ error: 'This shop cannot take card payments yet' }, { status: 409 });

    // With a platform fee we charge and pass the rest on; without one the
    // seller's own account charges.
    const feeBps = parseInt(process.env.STRIPE_PLATFORM_FEE_BPS || '0', 10);
    const fee = Math.floor((order.total * feeBps) / 10000);
    const paymentAccount = feeBps > 0 ? null : accountId;
    const options = paymentAccount ? { stripeAccount: paymentAccount } : undefined;

    const stripe = stripeClient();
    const currency = order.currency.toLowerCase();
    const discounts = order.discountAmount > 0
      ? [{ coupon: (await stripe.coupons.create({ amount_off: order.discountAmount, currency, duration: 'once', max_redemptions: 1, name: 'Discount' }, options)).id }]
      : undefined;
    const metadata = {
      userId: user.uid,
      orderId,
      sellerUserId: order.sellerUserId,
      ...(order.siteId ? { siteId: order.siteId } : {})
    };

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: order.items.map((item) => ({
        price_data: { currency, product_data: { name: item.name }, unit_amount: item.price },
        quantity: item.qty
      })),
      ...(discounts ? { discounts } : {}),
      success_url: process.env.NEXT_PUBLIC_CHECKOUT_SUCCESS_URL || shopPage(request, 'success'),
      cancel_url: process.env.NEXT_PUBLIC_CHECKOUT_CANCEL_URL || shopPage(request, 'cancelled'),
      metadata,
      payment_intent_data: {
        metadata,
        ...(paymentAccount ? {} : { transfer_data: { destination: accountId }, ...(fee > 0 ? { application_fee_amount: fee } : {}) })
      }
    }, options);

    // The webhook only believes a payment that arrives through this account.
    await orderRef.set({ paymentAccount }, { merge: true });
    return Response.json({ url: session.url });
  } catch (error) {
    console.error('cart-checkout error', error);
    return Response.json({ error: 'We could not open the payment page. Try again in a minute.' }, { status: 500 });
  }
}
