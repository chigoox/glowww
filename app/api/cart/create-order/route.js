export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { newBuyer } from '@/lib/buyer';
import { deliveryOf } from '@/lib/delivery';
import { adminDb } from '@/lib/firebaseAdmin';
import { loadProducts, saveStock, withReserved } from '@/lib/inventory';
import { applyDiscounts, currencyOf, loadSellerCodes, needsDelivery, priceLine } from '@/lib/orderPricing';
import { rateLimit } from '@/lib/rateLimit';
import { isDocId, readJson, refused } from '@/lib/routeGuard';
import { createOrderSchema, validate } from '@/lib/validation';

const conflict = (errorCode, message) => Response.json({ ok: false, errorCode, message, error: message }, { status: 409 });

// Turns a cart into an order awaiting payment and holds its stock. Prices, the
// currency, the seller, delivery and discounts all come from the shop's records.
// A visitor without an account gets a `guestId` back, which they need to pay.
export async function POST(request) {
  const body = await readJson(request);
  const { user, response } = await newBuyer(request, body.userId).catch((error) => ({ response: refused(error) }));
  if (response) return response;

  const parsed = validate(createOrderSchema, body);
  if (parsed.error) return Response.json({ ok: false, ...parsed.error, error: parsed.error.message }, { status: 400 });
  const { items, discounts = [], siteId, note } = parsed.data;
  if (!items.every((item) => isDocId(item.productId))) return conflict('NO_AVAILABLE_ITEMS', 'All items unavailable');

  const limited = await rateLimit({ keyParts: [user.uid, 'create_order'], limit: 30, windowMs: 60 * 1000 });
  if (limited.error) return Response.json({ ok: false, ...limited.error, error: limited.error.message }, { status: 429 });

  try {
    const result = await adminDb.runTransaction(async (transaction) => {
      const products = await loadProducts(transaction, items);
      const lines = [];
      const stockAdjustments = [];
      const sellers = new Set();
      for (const item of items) {
        const product = products.get(item.productId);
        const { line, variant, adjustment } = priceLine(product, item);
        if (adjustment) stockAdjustments.push(adjustment);
        if (!line) continue;
        const { stock, ...sold } = line;
        lines.push({
          ...sold,
          sku: variant?.sku || product.sku || null,
          name: variant?.name || product.name || product.title || 'Item',
          weight: variant?.weight || product.weight || null, // expected grams
          taxCode: variant?.taxCode || product.taxCode || null,
          image: product.images?.[0] || null,
          requiresShipping: needsDelivery(product),
          options: variant?.options || {}
        });
        sellers.add(product.userId);
        if (stock !== null) products.set(item.productId, withReserved(product, variant, line.qty));
      }
      if (!lines.length) return { problem: ['NO_AVAILABLE_ITEMS', 'All items unavailable'] };
      const [sellerUserId] = sellers;
      if (sellers.size > 1 || !isDocId(sellerUserId)) {
        return { problem: ['ONE_SELLER_PER_ORDER', 'These items are sold by different shops. Please order them separately.'] };
      }

      const currencies = new Set(lines.map((line) => currencyOf(products.get(line.productId))));
      if (currencies.size > 1) {
        return { problem: ['ONE_CURRENCY_PER_ORDER', 'These items are priced in different currencies. Please order them separately.'] };
      }
      const [currency] = currencies;

      const deliver = lines.some((line) => line.requiresShipping) ? await deliveryOf(sellerUserId) : null;
      const delivery = deliver?.price || 0;
      const { subtotal, applied, discountAmount, total: goods } = applyDiscounts({
        codes: discounts.length ? await loadSellerCodes(sellerUserId, siteId) : [],
        requested: discounts,
        lines,
        categories: lines.map((line) => products.get(line.productId).metadata?.category)
      });

      const total = goods + delivery;

      const now = Date.now();
      const orderRef = adminDb.collection('users').doc(user.uid).collection('orders').doc();
      const summary = {
        subtotal, delivery, total, discountAmount, currency, items: lines, needsDelivery: Boolean(deliver),
        note: note || null, siteId: siteId || null, status: 'pending', createdAt: now
      };
      for (const id of new Set(lines.map((line) => line.productId))) saveStock(transaction, id, products.get(id));
      transaction.set(orderRef, {
        ...summary,
        discounts: applied,
        deliverTo: deliver?.countries || null,
        lifecycleStatus: 'pending_payment',
        reservedAt: now,
        stockAdjustments,
        version: 1,
        sellerUserId,
        statusHistory: [{ from: null, to: 'pending_payment', at: now }]
      });
      transaction.set(adminDb.collection('sellers').doc(sellerUserId).collection('orders').doc(orderRef.id), {
        ...summary, userId: user.uid, orderId: orderRef.id
      });
      return {
        orderId: orderRef.id, ...(user.guest ? { guestId: user.uid } : {}), subtotal, delivery, total, discountAmount,
        stockAdjustments, sellerUserId, siteId: siteId || null, lifecycleStatus: 'pending_payment'
      };
    });

    if (result.problem) return conflict(...result.problem);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    console.error('create-order error', error);
    return Response.json({ ok: false, errorCode: 'CREATE_ORDER_FAILED', message: 'We could not start your order. Try again in a minute.', error: 'We could not start your order. Try again in a minute.' }, { status: 500 });
  }
}
