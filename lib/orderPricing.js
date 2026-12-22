// What a cart costs. The browser says which products and codes; the prices, the
// stock and the discounts come from the shop's own records.
import { adminDb } from '@/lib/firebaseAdmin';
import { available, findVariant } from '@/lib/inventory';
import { isDocId } from '@/lib/routeGuard';

function unitPrice(product, variant) {
  if (variant) return Math.round(parseFloat(variant.price || variant.metadata?.price || 0) * 100);
  const price = parseFloat(product.metadata?.price ?? product.price ?? 0);
  // Older products hold cents. Nothing in these shops costs 10,000 or more.
  return Math.round(price < 10000 ? price * 100 : price);
}

// `product` is the record, or undefined when it is gone. Returns the priced
// line, or why it cannot be bought.
export function priceLine(product, { productId, variantId = null, qty }) {
  const refused = (reason, toQty) => ({ adjustment: { productId, variantId, ...(toQty === undefined ? {} : { fromQty: qty, toQty }), reason } });
  if (!product) return refused('not_found');
  const variant = findVariant(product, variantId);
  if (product.hasVariants && variantId && !variant) return refused('variant_not_found');
  const price = unitPrice(product, variant);
  if (!(price > 0)) return refused('no_price');

  const left = available(product, variant);
  if (left === 0) return refused('out_of_stock', 0);
  const clamped = left !== null && qty > left;
  return {
    variant,
    line: { productId, variantId, qty: clamped ? left : qty, price, stock: left },
    ...(clamped ? refused('stock_clamped', left) : {})
  };
}

export const subtotalOf = (lines) => lines.reduce((sum, line) => sum + line.price * line.qty, 0);

// `codes` are the seller's own codes, `requested` what the shopper typed.
export function applyDiscounts({ codes, requested, lines, categories = [] }) {
  const subtotal = subtotalOf(lines);
  const applied = [];
  const rejected = [];
  let discountAmount = 0;

  const typed = [...new Map(requested.filter((r) => typeof r?.code === 'string').map((r) => [r.code.toLowerCase(), r.code])).values()];
  for (const code of typed) {
    const found = codes.find((c) => c.code?.toLowerCase() === code.toLowerCase());
    const problem = problemWith(found, { subtotal, lines, categories, applied });
    const worth = problem ? 0 : Math.round(found.type === 'Percent' ? subtotal * (found.amount / 100) : found.amount * 100);
    const amount = Math.min(worth, subtotal - discountAmount);
    if (problem || !(amount > 0)) {
      rejected.push({ code, reason: problem || 'zero_value' });
      continue;
    }
    discountAmount += amount;
    applied.push({
      code: found.code, type: found.type, amount: found.amount,
      stackable: found.stackable !== false, nonStackingGroup: found.nonStackingGroup || null
    });
  }
  return { subtotal, applied, rejected, discountAmount, total: subtotal - discountAmount };
}

function problemWith(found, { subtotal, lines, categories, applied }) {
  if (!found) return 'not_found';
  if (found.minSpend && subtotal < Math.round(found.minSpend * 100)) return 'min_spend';
  if (lines.some((line) => found.excludeProducts?.includes(line.productId))) return 'exclusion_product';
  if (categories.some((category) => found.excludeCategories?.includes(category))) return 'exclusion_category';
  if (applied.length && !found.stackable) return 'non_stackable';
  return null;
}

// Codes a seller made for all their sites, plus the ones for this site.
export async function loadSellerCodes(sellerUserId, siteId) {
  const seller = adminDb.collection('users').doc(sellerUserId);
  const snaps = await Promise.all([
    seller.collection('discounts').doc('global').get(),
    ...(isDocId(siteId) ? [seller.collection('sites').doc(siteId).collection('discounts').doc('codes').get()] : [])
  ]);
  return snaps.filter((snap) => snap.exists).flatMap((snap) => {
    const { discountCodes = [], privateCodes = [] } = snap.data();
    return [...discountCodes, ...privateCodes];
  });
}
