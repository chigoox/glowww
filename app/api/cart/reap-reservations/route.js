export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import crypto from 'crypto';
import { adminDb } from '@/lib/firebaseAdmin';
import { changeOrder } from '@/lib/orders';
import { readJson, requireAdmin } from '@/lib/routeGuard';

function hasInternalKey(request) {
  const expected = process.env.INTERNAL_ADMIN_KEY;
  const sent = request.headers.get('x-admin-key');
  if (!expected || !sent) return false;
  const digest = (value) => crypto.createHash('sha256').update(value).digest();
  return crypto.timingSafeEqual(digest(sent), digest(expected));
}

// Frees the stock of orders nobody paid for, once their payment page has closed. Run it on a schedule with the
// x-admin-key header, or as an admin. Body: { ttlMinutes?: 30, limit?: 50 }
export async function POST(request) {
  if (!hasInternalKey(request)) {
    const { response } = await requireAdmin(request);
    if (response) return response;
  }
  try {
    const { ttlMinutes = 30, limit = 50 } = await readJson(request);
    const cutoff = Date.now() - ttlMinutes * 60 * 1000;
    const waiting = await adminDb.collectionGroup('orders')
      .where('lifecycleStatus', '==', 'pending_payment').where('createdAt', '<', cutoff).orderBy('createdAt').limit(limit).get();
    let processed = 0;
    for (const { id, ref } of waiting.docs) {
      // A visitor's order hangs under an id that has no account of its own.
      const { result } = await changeOrder(ref.parent.parent?.id, id, (order) => (
        order.lifecycleStatus === 'pending_payment' && !(order.payBy > Date.now())
          ? { to: 'expired', stock: 'release', note: 'reservation_reaper', fields: { expiredAt: new Date() }, result: { expired: true } }
          : { result: {} }
      ));
      if (result?.expired) processed += 1;
    }
    return Response.json({ ok: true, processed, cutoff });
  } catch (e) {
    console.error('reap-reservations error', e);
    return Response.json({ ok: false, errorCode: 'REAPER_FAILED', message: 'Could not clear abandoned orders' }, { status: 500 });
  }
}
