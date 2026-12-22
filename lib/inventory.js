// Stock held for orders that are not paid yet. A product with variants keeps
// the count on the variant; `stock` or `inventory` missing means unlimited.
import { adminDb } from '@/lib/firebaseAdmin';

export const findVariant = (product, variantId) => (
  variantId && Array.isArray(product.variants)
    ? product.variants.find((v) => v.id === variantId || v.variantId === variantId) || null
    : null
);

const number = (value) => (typeof value === 'number' ? value : null);

// What is left to sell, or null when the shop does not count stock.
export function available(product, variant) {
  const holder = variant || product;
  const stock = number(holder.stock) ?? number(holder.inventory);
  return stock === null ? null : Math.max(0, stock - (number(holder.reserved) || 0));
}

export function withReserved(product, variant, change) {
  const next = (holder) => Math.max(0, (number(holder.reserved) || 0) + change);
  return variant
    ? { ...product, variants: product.variants.map((v) => (v === variant ? { ...v, reserved: next(v) } : v)) }
    : { ...product, reserved: next(product) };
}

// Firestore transactions must do every read before the first write, so
// products are loaded together, changed in memory and then saved.
export async function loadProducts(transaction, items) {
  const ids = [...new Set(items.map((item) => item.productId))];
  const products = new Map();
  for (const id of ids) {
    const snap = await transaction.get(adminDb.collection('products').doc(id));
    if (snap.exists) products.set(id, snap.data());
  }
  return products;
}

export function saveStock(transaction, productId, product) {
  const fields = ['stock', 'inventory', 'reserved', 'variants'].filter((field) => product[field] !== undefined);
  transaction.update(adminDb.collection('products').doc(productId), Object.fromEntries(fields.map((field) => [field, product[field]])));
}

const taken = (holder, qty) => {
  const field = ['stock', 'inventory'].find((name) => number(holder[name]) !== null);
  return field ? { ...holder, [field]: Math.max(0, holder[field] - qty) } : holder;
};

// Ends the hold on an order's stock. `shipped` also takes it off the shelf.
export function settleItems(transaction, products, items, { shipped = false } = {}) {
  for (const { productId, variantId, qty } of items) {
    let product = products.get(productId);
    if (!product) continue;
    if (shipped) {
      const variant = findVariant(product, variantId);
      product = variant
        ? { ...product, variants: product.variants.map((v) => (v === variant ? taken(v, qty) : v)) }
        : taken(product, qty);
    }
    products.set(productId, withReserved(product, findVariant(product, variantId), -qty));
  }
  for (const [id, product] of products) saveStock(transaction, id, product);
}
