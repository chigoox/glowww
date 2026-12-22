import { adminDb } from '@/lib/firebaseAdmin';
import { ORDER_STATES } from '@/lib/orderWords';
import { refuse, requireUser } from '@/lib/routeGuard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/seller/orders?sellerUserId=abc&limit=20&status=paid,fulfilled&cursor=1699999999999
// Returns orders from sellers/{sellerUserId}/orders ordered by createdAt desc.
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const { user, response } = await requireUser(req, searchParams.get('sellerUserId'));
    if (response) return response;
    const states = (searchParams.get('status') || '').split(',').filter(Boolean);
    if (!states.every((state) => Object.hasOwn(ORDER_STATES, state))) return refuse('BAD_REQUEST', 'Unknown order status');
    const limitRaw = parseInt(searchParams.get('limit') || '20', 10);
    const limit = Math.min(Math.max(limitRaw, 1), 50);
    const cursor = searchParams.get('cursor'); // createdAt timestamp (number)

    let ref = adminDb.collection('sellers').doc(user.uid).collection('orders');
    if(states.length) ref = ref.where('status', 'in', states);
    if(cursor && !Number.isNaN(Number(cursor))) ref = ref.where('createdAt','<', Number(cursor));
    ref = ref.orderBy('createdAt','desc').limit(limit + 1); // fetch one extra for pagination signal

    const snap = await ref.get();
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    let nextCursor = null;
    if(docs.length > limit) {
      docs.pop();
      nextCursor = docs[docs.length - 1].createdAt || null;
    }
    return Response.json({ ok:true, orders: docs, nextCursor });
  } catch (e) {
    console.error('seller orders list error', e);
    return Response.json({ ok: false, error: 'Your orders could not be loaded' }, { status:500 });
  }
}
