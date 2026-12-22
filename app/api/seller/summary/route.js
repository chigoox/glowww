import { adminDb } from '@/lib/firebaseAdmin';
import { requireUser } from '@/lib/routeGuard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAYS = 30;
const PAID_FOR = ['paid', 'fulfilled', 'refunded'];

// GET /api/seller/summary: how the signed-in person's shop did in the last 30 days.
// `revenue` is in cents per currency, less refunds.
export async function GET(request) {
  const { user, response } = await requireUser(request, new URL(request.url).searchParams.get('sellerUserId'));
  if (response) return response;
  try {
    const since = Date.now() - DAYS * 24 * 60 * 60 * 1000;
    const [recent, products] = await Promise.all([
      adminDb.collection('sellers').doc(user.uid).collection('orders').where('createdAt', '>=', since).get(),
      adminDb.collection('products').where('userId', '==', user.uid).count().get()
    ]);
    const sales = recent.docs.map((doc) => doc.data()).filter((order) => PAID_FOR.includes(order.status));
    const revenue = {};
    for (const { currency = 'USD', total = 0, refundedAmount = 0 } of sales) {
      revenue[currency] = (revenue[currency] || 0) + total - refundedAmount;
    }
    return Response.json({
      ok: true,
      days: DAYS,
      orders: sales.length,
      revenue,
      // Someone without an account gets a new ID with every order, so go by email.
      customers: new Set(sales.map((order) => order.customer?.email?.toLowerCase() || order.userId)).size,
      products: products.data().count
    });
  } catch (error) {
    console.error('Shop summary failed:', error);
    return Response.json({ ok: false, error: 'We could not load your shop numbers' }, { status: 500 });
  }
}
