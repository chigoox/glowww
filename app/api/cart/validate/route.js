export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { deliveryOf } from '@/lib/delivery';
import { adminDb } from '@/lib/firebaseAdmin';
import { applyDiscounts, currencyOf, loadSellerCodes, needsDelivery, priceLine } from '@/lib/orderPricing';
import { isDocId, readJson } from '@/lib/routeGuard';

const MAX_LINES = 100;

// Public: a shopper can check their cart before signing in.
// Body: { items: [{ productId, variantId, qty, price? }], discounts: [{ code }], siteId? }
export async function POST(request) {
  try {
    if (!adminDb) return Response.json({ ok: false, error: 'Admin not configured' }, { status: 500 });
    const { items, discount, discounts, siteId } = await readJson(request);
    if (!Array.isArray(items) || items.length > MAX_LINES) {
      return Response.json({ ok: false, error: 'Invalid payload' }, { status: 400 });
    }

    const ids = [...new Set(items.map((item) => item?.productId).filter(isDocId))];
    const snaps = await Promise.all(ids.map((id) => adminDb.collection('products').doc(id).get()));
    const products = new Map(snaps.filter((snap) => snap.exists).map((snap) => [snap.id, snap.data()]));

    const lines = [];
    const adjustments = [];
    const removedItemIds = [];
    let changed = false;
    for (const item of items) {
      const product = products.get(item?.productId);
      const qty = Math.max(1, parseInt(item?.qty, 10) || 1);
      const { line, variant, adjustment } = priceLine(product, { productId: item?.productId, variantId: item?.variantId || null, qty });
      if (adjustment) adjustments.push(adjustment);
      if (!line) { removedItemIds.push(item?.productId); continue; }
      if (line.price !== item.price) changed = true;
      const name = product.name || product.title || 'Product';
      lines.push({
        ...line,
        title: variant?.title ? `${name} - ${variant.title}` : name,
        image: (Array.isArray(product.images) ? product.images[0] : product.image) || ''
      });
    }

    const requested = [discount, ...(Array.isArray(discounts) ? discounts : [])].filter((code) => code?.code);
    const seller = lines.length ? products.get(lines[0].productId).userId : null;
    const bought = lines.map((line) => products.get(line.productId));
    const toDeliver = isDocId(seller) && bought.some(needsDelivery);
    const delivery = toDeliver ? (await deliveryOf(seller)).price : 0;
    const { subtotal, applied, rejected, discountAmount, total } = applyDiscounts({
      codes: requested.length && isDocId(seller) ? await loadSellerCodes(seller, siteId) : [],
      requested,
      lines,
      categories: bought.map((product) => product.metadata?.category)
    });

    return Response.json({
      ok: true, items: lines, subtotal, discounts: applied, discountAmount, delivery, needsDelivery: toDeliver, total: total + delivery,
      currency: bought.length ? currencyOf(bought[0]) : 'USD',
      changed: changed || adjustments.length > 0 || (requested.length > 0 && !applied.length),
      removedItemIds, adjustments, rejected
    });
  } catch (error) {
    console.error('cart validate error', error);
    return Response.json({ ok: false, error: 'Validation failed' }, { status: 500 });
  }
}
