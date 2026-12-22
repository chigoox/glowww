// What a product costs and how many are left. Published shops and the checkout
// both use this, so a shopper is charged what they were shown.
//
// A product with variants keeps the count on the variant. The product form
// counts in `quantity` once "Count stock" is on; older products count in
// `stock` or `inventory`. No count means there is no limit.

export const findVariant = (product, variantId) => (
  variantId && Array.isArray(product.variants)
    ? product.variants.find((v) => v.id === variantId || v.variantId === variantId) || null
    : null
);

export const number = (value) => (typeof value === 'number' ? value : null);

export const countedIn = (product, holder) => (
  product.trackQuantity === true ? 'quantity' : ['stock', 'inventory'].find((field) => number(holder[field]) !== null)
);

// What is left to sell, or null when the shop does not count stock.
export function available(product, variant) {
  const holder = variant || product;
  const field = countedIn(product, holder);
  return field ? Math.max(0, (number(holder[field]) || 0) - (number(holder.reserved) || 0)) : null;
}

// In cents.
export function unitPrice(product, variant) {
  if (variant) return Math.round(parseFloat(variant.price || variant.metadata?.price || 0) * 100);
  const price = parseFloat(product.metadata?.price ?? product.price ?? 0);
  // Older products hold cents. Nothing in these shops costs 10,000 or more.
  return Math.round(price < 10000 ? price * 100 : price);
}
