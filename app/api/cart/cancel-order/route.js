export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { knownBuyer } from '@/lib/buyer';
import { changeOrder, isSeller, notYours, once, orderResponse, problem } from '@/lib/orders';
import { closePaymentPage } from '@/lib/paymentPage';
import { rateLimit } from '@/lib/rateLimit';
import { readJson, refuse } from '@/lib/routeGuard';
import { cancelSchema, validate } from '@/lib/validation';

const DROPPED = ['canceled', 'expired'];

// The buyer or the seller drops an unpaid order. Body: { userId: the buyer, orderId },
// where a visitor without an account sends the guestId they got with their order.
export async function POST(request) {
  const body = await readJson(request);
  const { user, response } = await knownBuyer(request, body.userId);
  if (response) return response;
  const { data, error } = validate(cancelSchema, body);
  if (error) return refuse('BAD_REQUEST', error.message);
  const limited = await rateLimit({ keyParts: [user.uid, 'cancel'], limit: 20, windowMs: 5 * 60 * 1000 });
  if (limited.error) return Response.json({ ok: false, ...limited.error }, { status: 429 });

  const check = (order) => {
    if (user.uid !== data.userId && !isSeller(user, order)) return notYours();
    if (DROPPED.includes(order.lifecycleStatus)) return { result: { alreadyDone: true } };
    return order.lifecycleStatus === 'pending_payment' ? null : tooLate();
  };

  try {
    return orderResponse(await once(request, user, 'cancel', async () => {
      const found = await changeOrder(data.userId, data.orderId, (order) => check(order) || { result: { order } });
      if (!found.result?.order) return found;
      if (!(await closePaymentPage(found.result.order))) return tooLate();
      return changeOrder(data.userId, data.orderId, (order) => (
        check(order) || { to: 'canceled', stock: 'release', note: 'user_cancel', fields: { canceledAt: new Date() } }
      ));
    }));
  } catch (e) {
    console.error('cancel-order error', e);
    return orderResponse(problem(500, 'CANCEL_FAILED', 'The order could not be cancelled'));
  }
}

const tooLate = () => problem(409, 'NOT_CANCELABLE', 'This order can no longer be cancelled');
