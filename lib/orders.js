// An order lives with its buyer (users/{buyer}/orders/{id}); the seller keeps a
// short copy (sellers/{seller}/orders/{id}). This is the only place that moves
// an order to its next state, so its stock and both copies always agree.
import crypto from 'crypto';
import { adminDb } from '@/lib/firebaseAdmin';
import { withIdempotency } from '@/lib/idempotency';
import { loadProducts, settleItems } from '@/lib/inventory';
import { isDocId } from '@/lib/routeGuard';

const HISTORY_LIMIT = 200;

export const problem = (status, errorCode, message) => ({ problem: { status, errorCode, message } });

// `decide(order)` answers with one of
//   problem(...)                       refuse
//   { result }                         nothing to change
//   { to, note, stock, fields, entry } change it; stock is 'release' or 'ship'
export async function changeOrder(buyerId, orderId, decide) {
  const missing = problem(404, 'NOT_FOUND', 'Order not found');
  if (!isDocId(buyerId) || !isDocId(orderId)) return missing;
  const orderRef = adminDb.collection('users').doc(buyerId).collection('orders').doc(orderId);

  return adminDb.runTransaction(async (transaction) => {
    const snap = await transaction.get(orderRef);
    if (!snap.exists) return missing;
    const order = snap.data();
    const change = decide(order);
    if (change.problem || !change.fields && !change.to) return change;

    const items = Array.isArray(order.items) ? order.items : [];
    if (change.stock) {
      const products = await loadProducts(transaction, items);
      settleItems(transaction, products, items, { shipped: change.stock === 'ship' });
    }

    const from = order.lifecycleStatus || order.status || 'pending_payment';
    const to = change.to || from;
    const moved = to !== from ? { status: to, lifecycleStatus: to } : {};
    const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    transaction.update(orderRef, {
      ...change.fields,
      ...moved,
      updatedAt: new Date(),
      statusHistory: [...history, { from, to, at: Date.now(), note: change.note || null, ...change.entry }].slice(-HISTORY_LIMIT)
    });
    if (isDocId(order.sellerUserId)) {
      const { status = order.status || from } = moved;
      transaction.set(
        adminDb.collection('sellers').doc(order.sellerUserId).collection('orders').doc(orderId),
        { ...change.fields, status, userId: buyerId, orderId, updatedAt: new Date() },
        { merge: true }
      );
    }
    return { result: change.result || {} };
  });
}

// `amount` is everything given back so far. Stripe's webhook and our own refund
// both report it, in either order, so the larger one is the truth.
export const refunded = (order, amount, inFull) => ({
  ...(inFull ? { to: 'refunded', stock: order.lifecycleStatus === 'paid' ? 'release' : undefined } : {}),
  fields: { refundedAmount: Math.max(order.refundedAmount || 0, amount), refundedAt: new Date() }
});

export const isSeller = (user, order) => order.sellerUserId === user.uid || user.roles.includes('admin');
export const notYours = () => problem(403, 'FORBIDDEN_OWNERSHIP', 'This order belongs to another account');

export const orderResponse = ({ problem: refused, result }) => (refused
  ? Response.json({ ok: false, errorCode: refused.errorCode, message: refused.message, error: refused.message }, { status: refused.status })
  : Response.json({ ok: true, ...result }));

// Runs `work` once per Idempotency-Key. The key comes from the browser, so it
// only ever finds results of the same person doing the same thing.
export async function once(request, user, action, work) {
  const sent = request.headers.get('Idempotency-Key')?.trim();
  const key = sent && crypto.createHash('sha256').update(JSON.stringify([user.uid, action, sent])).digest('hex');
  const { payload } = await withIdempotency(adminDb, key, work);
  return payload.pending ? problem(409, 'IN_PROGRESS', 'This is already being done') : payload;
}
