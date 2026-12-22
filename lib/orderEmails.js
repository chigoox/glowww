// The emails an order sends. By the time one goes out the order has already
// moved on, so a failure is noted and never undoes it or reaches the caller.
import { adminDb } from '@/lib/firebaseAdmin';
import { sendCustomEmail, sendEmail } from '@/lib/email/send';
import { money } from '@/lib/format';
import { lineName, orderNumber } from '@/lib/orderWords';
import { isDocId } from '@/lib/routeGuard';

const noted = (what, work) => work.catch((error) => console.error(`${what} was not sent:`, error));
const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// From the shop's site when there is one, and answered by its owner either way.
async function sender({ sellerUserId, siteId }) {
  const owner = adminDb.collection('users').doc(sellerUserId);
  const [account, site] = await Promise.all([owner.get(), isDocId(siteId) ? owner.collection('sites').doc(siteId).get() : null]);
  const email = account.data()?.email;
  return { email, from: { userId: sellerUserId, userEmail: email, ...(site?.exists ? { siteId } : { replyTo: email }) } };
}

const itemsOf = (order) => order.items.map((line, i) => ({ id: i, name: lineName(line), quantity: line.qty, price: line.price }));

export const orderPaid = (orderId, order) => noted(`A receipt for order ${orderId}`, (async () => {
  const { email: seller, from } = await sender(order);
  const { customer = {}, currency, total, discountAmount, delivery, needsDelivery } = order;
  const number = orderNumber(orderId);
  await Promise.all([
    customer.email && noted(`The buyer's receipt for order ${orderId}`, sendEmail({
      ...from, to: customer.email, templateKey: 'order.confirmation',
      data: { orderNumber: number, items: itemsOf(order), total, currency, discount: discountAmount || 0, delivery: delivery || 0, needsDelivery: Boolean(needsDelivery), userName: customer.name || '' }
    })),
    seller && noted(`The seller's notice of order ${orderId}`, sendCustomEmail({
      to: seller, userId: order.sellerUserId, subject: `New order ${number}: ${money(total, currency)}`, html: notice(order)
    }))
  ]);
})());

function notice({ customer = {}, items, needsDelivery }) {
  const link = new URL('/dashboard?tab=shop&adminMenu=Orders', process.env.PLATFORM_BASE_URL).href;
  return `<p>${escapeHtml(customer.name || customer.email || 'Someone')} bought:</p>`
    + `<ul>${items.map((line) => `<li>${line.qty} × ${escapeHtml(lineName(line))}</li>`).join('')}</ul>`
    + `<p><a href="${escapeHtml(link)}">${needsDelivery ? 'See where to send it' : 'See the order'}</a></p>`;
}

export const orderSent = (orderId, order) => noted(`The "on its way" email for order ${orderId}`, (async () => {
  if (!order.needsDelivery || !order.customer?.email) return;
  const { from } = await sender(order);
  await sendEmail({
    ...from, to: order.customer.email, templateKey: 'order.shipped',
    data: { order: { orderNumber: orderNumber(orderId), items: itemsOf(order) }, trackingUrl: order.trackingUrl || null }
  });
})());
