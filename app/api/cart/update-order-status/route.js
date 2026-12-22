export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { changeOrder, isSeller, notYours, orderResponse, problem } from '@/lib/orders';
import { rateLimit } from '@/lib/rateLimit';
import { readJson, refuse, requireUser } from '@/lib/routeGuard';
import { updateOrderStatusSchema, validate } from '@/lib/validation';

// The seller's own bookkeeping: notes and adjustments. Paying, sending,
// cancelling and refunding have their own routes because they move money or stock.
// Body: { userId: the buyer, orderId, adjustments?: [{ type, amount, note }], note? }
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const { data, error } = validate(updateOrderStatusSchema, await readJson(request));
  if (error) return refuse('BAD_REQUEST', error.message);
  const limited = await rateLimit({ keyParts: [user.uid, 'update_status'], limit: 60, windowMs: 5 * 60 * 1000 });
  if (limited.error) return Response.json({ ok: false, ...limited.error }, { status: 429 });

  const { userId, orderId, adjustments = [], note } = data;
  try {
    return orderResponse(await changeOrder(userId, orderId, (order) => {
      if (!isSeller(user, order)) return notYours();
      if (!adjustments.length && !note) return problem(400, 'NOTHING_TO_DO', 'Add a note or an adjustment');
      const kept = Array.isArray(order.adjustments) ? order.adjustments : [];
      return { note, fields: { adjustments: [...kept, ...adjustments.map((a) => ({ ...a, at: Date.now() }))].slice(-500) } };
    }));
  } catch (e) {
    console.error('update-order-status error', e);
    return orderResponse(problem(500, 'UPDATE_STATUS_FAILED', 'The order could not be updated'));
  }
}
