// Paying, from the shopper's browser. While an order waits for payment it holds
// stock, so this browser remembers which one it is, for each shop.
import { askServer } from '@/lib/authFetch';
import { orderNumber } from '@/lib/orderWords';

const keyFor = (siteId) => `ed5_unpaid_order__${siteId || 'global'}`;

// Storage can be switched off. The order still works; it just can't be let go of early.
const kept = (use) => { try { return use(localStorage); } catch { return null; } };

const remember = (siteId, order) => kept((storage) => storage.setItem(keyFor(siteId), JSON.stringify(order)));

const takeUnpaidOrder = (siteId) => kept((storage) => {
  const order = JSON.parse(storage.getItem(keyFor(siteId)));
  storage.removeItem(keyFor(siteId));
  return order;
});

// Makes the order and gives back { order, url }, where `url` is its payment page.
// Throws with the server's own words.
export async function openPayment({ siteId, sellerUserId, userId, items, codes, note }) {
  const order = await askServer('POST', '/api/cart/create-order', {
    ...(userId ? { userId } : {}), sellerUserId, siteId, items, discounts: codes.map((code) => ({ code })), ...(note ? { note } : {})
  });
  const { orderId, guestId } = order;
  remember(siteId, { orderId, userId: guestId || userId });
  const { url } = await askServer('POST', '/api/stripe/cart-checkout', { meta: { orderId, ...(guestId ? { guestId } : {}) } });
  return { order, url };
}

// Puts back what this shopper's last unpaid order was holding. The server keeps
// the order when it has been paid for after all.
export async function dropUnpaidOrder(siteId) {
  const order = takeUnpaidOrder(siteId);
  if (order) await askServer('POST', '/api/cart/cancel-order', order).catch(() => {});
}

// The shopper is back from paying. Gives the number of their order, or null when
// it wasn't made in this browser.
export function finishOrder(siteId) {
  const order = takeUnpaidOrder(siteId);
  return order && orderNumber(order.orderId);
}

// How the shopper came back from the payment page, and the address without saying so.
export function readReturn(href) {
  const url = new URL(href);
  const outcome = url.searchParams.get('checkout');
  if (outcome !== 'success' && outcome !== 'cancelled') return null;
  url.searchParams.delete('checkout');
  return { outcome, address: url.href };
}
