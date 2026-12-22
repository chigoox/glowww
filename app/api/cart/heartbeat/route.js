export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { cartRef } from '@/lib/savedCart';
import { readJson, requireUser } from '@/lib/routeGuard';

// Notes that a shopper is still active, at most every few minutes. Body: { userId, siteId? }
export async function POST(request) {
  const { userId, siteId } = await readJson(request);
  const { user, response } = await requireUser(request, userId);
  if (response) return response;
  try {
    const now = Date.now();
    await cartRef(user.uid, siteId).set({ lastActivityAt: now, recoverable: true, siteId: siteId || null }, { merge: true });
    return Response.json({ ok: true, writtenAt: now, siteScoped: Boolean(siteId) });
  } catch (error) {
    console.error('cart heartbeat error', error);
    return Response.json({ error: 'Heartbeat failed' }, { status: 500 });
  }
}
