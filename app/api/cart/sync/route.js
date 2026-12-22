export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { adminDb } from '@/lib/firebaseAdmin';
import { cartRef } from '@/lib/savedCart';
import { isDocId, readJson, refuse, requireUser } from '@/lib/routeGuard';

const keyOf = (line) => `${line.productId}::${line.variantId || ''}`;
const list = (value) => (Array.isArray(value) ? value : []);

// Merges this device's cart into the saved one. For each line the newest change
// wins, and a removal is remembered so another device does not bring it back.
// Body: { userId, clientId, siteId?, items, removedKeys, discounts, currency }
export async function POST(request) {
  const { userId, clientId, siteId, items = [], removedKeys = [], discounts = [], currency } = await readJson(request);
  const { user, response } = await requireUser(request, userId);
  if (response) return response;
  if (!clientId || !Array.isArray(items) || !Array.isArray(removedKeys) || !items.every((line) => isDocId(line?.productId))) {
    return refuse('BAD_REQUEST', 'Invalid cart');
  }

  try {
    const ref = cartRef(user.uid, siteId);
    const cart = await adminDb.runTransaction(async (transaction) => {
      const snap = await transaction.get(ref);
      const saved = snap.exists ? snap.data() : {};
      const now = Date.now();
      const lines = new Map(list(saved.items).map((line) => [keyOf(line), line]));
      const removed = new Map(list(saved.removedLines).map((line) => [line.key, line]));
      for (const key of removedKeys) removed.set(key, { key, removedAt: now });

      for (const line of items) {
        const updatedAt = line.lineUpdatedAt || now;
        if (updatedAt > (lines.get(keyOf(line))?.lineUpdatedAt || 0)) {
          lines.set(keyOf(line), {
            productId: line.productId, variantId: line.variantId || null, qty: line.qty, price: line.price, lineUpdatedAt: updatedAt
          });
        }
      }
      for (const [key, { removedAt }] of removed) {
        if (lines.has(key) && removedAt >= (lines.get(key).lineUpdatedAt || 0)) lines.delete(key);
      }

      const merged = {
        items: [...lines.values()],
        removedLines: [...removed.values()].slice(-200),
        discounts: list(discounts),
        currency: currency || saved.currency || 'USD',
        updatedAt: now,
        lastActivityAt: now,
        recoverable: true,
        version: (saved.version || 0) + 1,
        lastClientId: clientId,
        siteId: siteId || null
      };
      transaction.set(ref, merged, { merge: true });
      return merged;
    });
    return Response.json({ ok: true, cart });
  } catch (error) {
    console.error('cart sync error', error);
    return Response.json({ error: 'Sync failed' }, { status: 500 });
  }
}
