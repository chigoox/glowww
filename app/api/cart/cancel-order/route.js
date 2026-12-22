export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { changeOrder, isSeller, notYours, once, orderResponse, problem } from '@/lib/orders';
import { rateLimit } from '@/lib/rateLimit';
import { readJson, refuse, requireUser } from '@/lib/routeGuard';
import { cancelSchema, validate } from '@/lib/validation';

// The buyer or the seller drops an unpaid order. Body: { userId: the buyer, orderId }
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const { data, error } = validate(cancelSchema, await readJson(request));
  if (error) return refuse('BAD_REQUEST', error.message);
  const limited = await rateLimit({ keyParts: [user.uid, 'cancel'], limit: 20, windowMs: 5 * 60 * 1000 });
  if (limited.error) return Response.json({ ok: false, ...limited.error }, { status: 429 });

  try {
    return orderResponse(await once(request, user, 'cancel', () => changeOrder(data.userId, data.orderId, (order) => {
      if (user.uid !== data.userId && !isSeller(user, order)) return notYours();
      if (order.lifecycleStatus === 'canceled') return { result: { alreadyDone: true } };
      if (order.lifecycleStatus !== 'pending_payment') return problem(409, 'NOT_CANCELABLE', 'This order can no longer be cancelled');
      return { to: 'canceled', stock: 'release', note: 'user_cancel', fields: { canceledAt: new Date() } };
    })));
  } catch (e) {
    console.error('cancel-order error', e);
    return orderResponse(problem(500, 'CANCEL_FAILED', 'The order could not be cancelled'));
  }
}
