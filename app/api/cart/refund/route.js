export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { stripeClient } from '@/lib/billing';
import { changeOrder, isSeller, notYours, once, orderResponse, problem, refunded } from '@/lib/orders';
import { rateLimit } from '@/lib/rateLimit';
import { readJson, refuse, requireUser } from '@/lib/routeGuard';
import { refundSchema, validate } from '@/lib/validation';

// The seller gives money back. Body: { userId: the buyer, orderId, amount in cents }
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const { data, error } = validate(refundSchema, await readJson(request));
  if (error) return refuse('BAD_REQUEST', error.message);
  const limited = await rateLimit({ keyParts: [user.uid, 'refund'], limit: 10, windowMs: 5 * 60 * 1000 });
  if (limited.error) return Response.json({ ok: false, ...limited.error }, { status: 429 });
  if (!process.env.STRIPE_SECRET_KEY) return Response.json({ ok: false, error: 'Stripe not configured' }, { status: 500 });

  const { userId, orderId, amount } = data;
  try {
    return orderResponse(await once(request, user, 'refund', async () => {
      const checked = await changeOrder(userId, orderId, (order) => {
        if (!isSeller(user, order)) return notYours();
        const paymentIntent = order.stripe?.paymentIntent;
        if (!paymentIntent) return problem(409, 'NOT_PAID', 'This order has no payment to refund');
        if (amount > order.total - (order.refundedAmount || 0)) return problem(409, 'TOO_MUCH', 'That is more than was paid');
        return { result: { paymentIntent, account: order.paymentAccount || null, before: order.refundedAmount || 0 } };
      });
      if (checked.problem) return checked;

      // A charge on the platform's account was passed on to the seller, so the
      // refund has to be taken back from them.
      const { paymentIntent, account, before } = checked.result;
      const refund = await stripeClient().refunds.create(
        { payment_intent: paymentIntent, amount, ...(account ? {} : { reverse_transfer: true }) },
        account ? { stripeAccount: account } : undefined
      );
      return changeOrder(userId, orderId, (order) => ({
        ...refunded(order, before + amount, before + amount >= order.total),
        note: 'refund',
        entry: { refundAmount: amount },
        result: { refundId: refund.id }
      }));
    }));
  } catch (e) {
    console.error('refund error', e);
    return orderResponse(problem(500, 'REFUND_FAILED', 'The refund did not go through'));
  }
}
