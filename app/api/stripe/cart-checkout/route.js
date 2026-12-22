export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { knownBuyer } from '@/lib/buyer';
import { adminDb } from '@/lib/firebaseAdmin';
import { stripeClient } from '@/lib/billing';
import { changeOrder } from '@/lib/orders';
import { lineName } from '@/lib/orderWords';
import { accountOptions, closePaymentPage } from '@/lib/paymentPage';
import { withQuery } from '@/lib/returnPath';
import { isDocId, readJson, refuse } from '@/lib/routeGuard';

// Stripe keeps a page open for 30 minutes at the least. The extra minute covers
// the time the request takes to reach it.
const PAGE_OPEN_MS = 31 * 60 * 1000;
const PAID_ALREADY = 'This order is no longer waiting for payment';

// Back to the shop page the shopper came from.
function shopPage(request, outcome) {
  const { origin } = new URL(request.url);
  const from = URL.parse(request.headers.get('referer') || '');
  const path = from?.origin === origin ? `${from.pathname}${from.search}` : '/';
  return `${origin}${withQuery(path, { checkout: outcome })}`;
}

// Body: { meta: { orderId, guestId? } }, with the guestId a visitor got with their
// order. Everything charged comes from the saved order. When no page can be
// opened the order is dropped, so its stock goes back on the shelf.
export async function POST(request) {
  const body = await readJson(request);
  const { user, response } = await knownBuyer(request, body.meta?.guestId);
  if (response) return response;
  const orderId = body.meta?.orderId;
  if (!isDocId(orderId)) return refuse('BAD_REQUEST', 'orderId required');
  if (!process.env.STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe not configured' }, { status: 500 });

  const giveUp = () => changeOrder(user.uid, orderId, (order) => (order.lifecycleStatus === 'pending_payment'
    ? { to: 'canceled', stock: 'release', note: 'no_payment_page', fields: { canceledAt: new Date() } }
    : { result: {} }));

  try {
    const orderRef = adminDb.collection('users').doc(user.uid).collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) return Response.json({ error: 'Order not found' }, { status: 404 });
    const order = orderSnap.data();
    if (order.lifecycleStatus !== 'pending_payment') {
      return Response.json({ error: PAID_ALREADY }, { status: 409 });
    }
    if (!(await closePaymentPage(order))) return Response.json({ error: PAID_ALREADY }, { status: 409 });

    const sellerSnap = await adminDb.collection('stripe_connect').doc(order.sellerUserId).get();
    const accountId = sellerSnap.exists ? sellerSnap.data().accountId : null;
    if (!accountId) {
      await giveUp();
      return Response.json({ error: 'This shop cannot take card payments yet' }, { status: 409 });
    }

    // With a platform fee we charge and pass the rest on; without one the
    // seller's own account charges.
    const feeBps = parseInt(process.env.STRIPE_PLATFORM_FEE_BPS || '0', 10);
    const fee = Math.floor((order.total * feeBps) / 10000);
    const paymentAccount = feeBps > 0 ? null : accountId;
    const options = accountOptions(paymentAccount);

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

    const payBy = Date.now() + PAGE_OPEN_MS;
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      expires_at: Math.floor(payBy / 1000),
      line_items: order.items.map((item) => ({
        price_data: { currency, product_data: { name: lineName(item) }, unit_amount: item.price },
        quantity: item.qty
      })),
      ...(discounts ? { discounts } : {}),
      ...(order.needsDelivery ? {
        shipping_address_collection: { allowed_countries: order.deliverTo },
        phone_number_collection: { enabled: true },
        shipping_options: [{ shipping_rate_data: { type: 'fixed_amount', fixed_amount: { amount: order.delivery, currency }, display_name: 'Delivery' } }]
      } : {}),
      success_url: process.env.NEXT_PUBLIC_CHECKOUT_SUCCESS_URL || shopPage(request, 'success'),
      cancel_url: process.env.NEXT_PUBLIC_CHECKOUT_CANCEL_URL || shopPage(request, 'cancelled'),
      metadata,
      payment_intent_data: {
        metadata,
        ...(paymentAccount ? {} : { transfer_data: { destination: accountId }, ...(fee > 0 ? { application_fee_amount: fee } : {}) })
      }
    }, options);

    // The webhook only believes a payment that arrives through this account.
    await orderRef.set({ paymentAccount, checkoutSessionId: session.id, payBy }, { merge: true });
    return Response.json({ url: session.url });
  } catch (error) {
    console.error('cart-checkout error', error);
    await giveUp().catch((problem) => console.error('Could not free the stock of an order without a payment page:', problem));
    return Response.json({ error: 'We could not open the payment page. Try again in a minute.' }, { status: 500 });
  }
}
