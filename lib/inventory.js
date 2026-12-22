// Stock held for orders that are not paid yet.
import { adminDb } from '@/lib/firebaseAdmin';
import { countedIn, findVariant, number } from '@/lib/selling';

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
  const fields = ['stock', 'inventory', 'quantity', 'reserved', 'variants'].filter((field) => product[field] !== undefined);
  if (!fields.length) return; // nobody counts this product
  transaction.update(adminDb.collection('products').doc(productId), Object.fromEntries(fields.map((field) => [field, product[field]])));
}

const taken = (product, holder, qty) => {
  const field = countedIn(product, holder);
  return field ? { ...holder, [field]: Math.max(0, (number(holder[field]) || 0) - qty) } : holder;
};

// Ends the hold on an order's stock. `shipped` also takes it off the shelf.
export function settleItems(transaction, products, items, { shipped = false } = {}) {
  for (const { productId, variantId, qty } of items) {
    let product = products.get(productId);
    if (!product) continue;
    if (shipped) {
      const variant = findVariant(product, variantId);
      product = variant
        ? { ...product, variants: product.variants.map((v) => (v === variant ? taken(product, v, qty) : v)) }
        : taken(product, product, qty);
    }
    products.set(productId, withReserved(product, findVariant(product, variantId), -qty));
  }
  for (const [id, product] of products) saveStock(transaction, id, product);
}
