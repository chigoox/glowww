export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { orderSent } from '@/lib/orderEmails';
import { changeOrder, isSeller, notYours, once, orderResponse, problem } from '@/lib/orders';
import { rateLimit } from '@/lib/rateLimit';
import { readJson, refuse, requireUser } from '@/lib/routeGuard';
import { fulfillSchema, validate } from '@/lib/validation';

// The seller sends a paid order. Body: { userId: the buyer, orderId, trackingUrl? }
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const { data, error } = validate(fulfillSchema, await readJson(request));
  if (error) return refuse('BAD_REQUEST', error.message);
  const limited = await rateLimit({ keyParts: [user.uid, 'fulfill'], limit: 30, windowMs: 5 * 60 * 1000 });
  if (limited.error) return Response.json({ ok: false, ...limited.error }, { status: 429 });

  try {
    return orderResponse(await once(request, user, 'fulfill', async () => {
      const { problem: refused, result } = await changeOrder(data.userId, data.orderId, (order) => {
        if (!isSeller(user, order)) return notYours();
        if (order.lifecycleStatus === 'fulfilled') return { result: { alreadyDone: true } };
        if (order.lifecycleStatus !== 'paid') return problem(409, 'NOT_PAID', 'This order is not paid');
        const fields = { fulfilledAt: new Date(), ...(data.trackingUrl ? { trackingUrl: data.trackingUrl } : {}) };
        return { to: 'fulfilled', stock: 'ship', fields, result: { sent: { ...order, ...fields } } };
      });
      if (refused || !result.sent) return { problem: refused, result };
      await orderSent(data.orderId, result.sent);
      return { result: {} };
    }));
  } catch (e) {
    console.error('fulfill-order error', e);
    return orderResponse(problem(500, 'FULFILL_FAILED', 'The order could not be updated'));
  }
}
