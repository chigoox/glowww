// The buyer hears from the shop when an order is paid and when it is sent.
jest.mock('@/lib/firebaseAdmin', () => {
  const state = { adminDb: null, adminAuth: null };
  return { __esModule: true, get adminDb() { return state.adminDb; }, get db() { return state.adminDb; }, get adminAuth() { return state.adminAuth; }, state };
});
jest.mock('stripe', () => jest.requireActual('../support/fakeStripe'));
const mockPost = { sent: [], failure: null };
jest.mock('postmark', () => ({
  ServerClient: class {
    async sendEmail(email) {
      if (mockPost.failure) throw mockPost.failure;
      mockPost.sent.push(email);
      return { MessageID: `pm-${mockPost.sent.length}` };
    }
  }
}));

Object.assign(process.env, {
  PLATFORM_BASE_URL: 'https://studio.test', POSTMARK_TOKEN_PLATFORM_TRANS: 'platform', POSTMARK_TOKEN_SITES_TRANS: 'sites',
  EMAIL_UNSUB_HMAC_SECRET: 'unsubscribe-secret', STRIPE_SECRET_KEY: 'sk_test', STRIPE_WEBHOOK_SECRET: 'whsec'
});

const { openingTab } = require('@/lib/dashboard');
const { state } = require('@/lib/firebaseAdmin');
const { createFakeFirestore } = require('../support/fakeFirestore');
const { resetStripe } = require('../support/fakeStripe');
const { call, createFakeAuth } = require('../support/http');
const webhook = require('@/app/api/stripe/webhook/route');
const fulfill = require('@/app/api/cart/fulfill-order/route');

const ORDER = {
  sellerUserId: 'sam', siteId: 's1', currency: 'USD', subtotal: 2500, discountAmount: 250, delivery: 450, total: 2700, needsDelivery: true,
  lifecycleStatus: 'pending_payment', paymentAccount: 'acct_sam', items: [{ productId: 'mug', variantId: null, qty: 2, price: 1250, name: 'Mug & saucer' }]
};
const seed = (over) => {
  state.adminDb = createFakeFirestore({
    'users/sam': { email: 'sam@example.test' }, 'users/sam/sites/s1': { name: 'Fade Room' },
    'products/mug': { userId: 'sam', trackQuantity: true, quantity: 5, reserved: 2 },
    'users/guest_1/orders/order-abc123': { ...ORDER, ...over }
  });
};
const order = () => state.adminDb.read('users/guest_1/orders/order-abc123');
const pays = (over) => webhook.POST(call('/api/stripe/webhook', {
  method: 'POST', headers: { 'stripe-signature': 'signed-by-stripe' },
  body: { type: 'checkout.session.completed', account: 'acct_sam', data: { object: {
    id: 'cs_1', payment_intent: 'pi_1', payment_status: 'paid', metadata: { userId: 'guest_1', orderId: 'order-abc123' },
    customer_details: { name: 'Bea', email: 'bea@example.test', phone: null }, ...over
  } } }
}));
const to = (address) => mockPost.sent.filter((email) => email.To === address);
const sends = (body) => fulfill.POST(call('/api/cart/fulfill-order', { method: 'POST', as: 'sam', body: { userId: 'guest_1', orderId: 'order-abc123', ...body } }));

beforeEach(() => {
  resetStripe({});
  state.adminAuth = createFakeAuth();
  Object.assign(mockPost, { sent: [], failure: null });
  seed();
});

describe('when an order is paid', () => {
  it('the buyer gets a receipt from the shop, once', async () => {
    await pays();
    await pays();
    expect(to('bea@example.test')).toHaveLength(1);
    const [email] = to('bea@example.test');
    expect(email.ReplyTo).toBe('sam@example.test');
    expect(email.Subject).toContain('ABC123');
    for (const words of ['Fade Room', 'Mug & saucer', '$12.50', '$2.50', '$4.50', '$27.00']) expect(email.TextBody).toContain(words);
  });

  it('the seller is told, once, with a way to the order', async () => {
    await pays();
    await pays();
    expect(to('sam@example.test')).toHaveLength(1);
    const [email] = to('sam@example.test');
    expect(email.Subject).toContain('$27.00');
    expect(email.TextBody).toContain('2 × Mug & saucer');
    expect(email.HtmlBody).toContain('2 × Mug &amp; saucer');
    const link = new URL(email.HtmlBody.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
    expect(link.origin + link.pathname).toBe('https://studio.test/dashboard');
    expect(openingTab(link.search)).toBe('ecommerce');
    expect(link.searchParams.get('adminMenu')).toBe('Orders');
  });

  it('the receipt still goes when the shop named a site it does not have', async () => {
    seed({ siteId: 'gone' });
    await pays();
    expect(to('bea@example.test')[0].ReplyTo).toBe('sam@example.test');
  });

  it('nobody is told while a bank payment is still on its way', async () => {
    await pays({ payment_status: 'unpaid' });
    expect(mockPost.sent).toEqual([]);
  });

  it('it stays paid when the email cannot be sent', async () => {
    mockPost.failure = new Error('Postmark is down');
    expect((await pays()).status).toBe(200);
    expect(order().lifecycleStatus).toBe('paid');
  });
});

describe('when an order is sent', () => {
  const paid = { lifecycleStatus: 'paid', customer: { name: 'Bea', email: 'bea@example.test', phone: null } };

  it('the buyer is told, with the tracking link', async () => {
    seed(paid);
    expect((await sends({ trackingUrl: 'https://track.example/1Z' })).status).toBe(200);
    expect((await sends()).status).toBe(200);
    expect(mockPost.sent).toHaveLength(1);
    expect(mockPost.sent[0]).toMatchObject({ To: 'bea@example.test' });
    for (const words of ['ABC123', 'Mug & saucer', 'https://track.example/1Z', 'Fade Room']) expect(mockPost.sent[0].TextBody).toContain(words);
  });

  it('says nothing about sending when there was nothing to send', async () => {
    seed({ ...paid, needsDelivery: false });
    await sends();
    expect(mockPost.sent).toEqual([]);
  });

  it('is still marked as sent when the email cannot be', async () => {
    seed(paid);
    mockPost.failure = new Error('Postmark is down');
    expect((await sends()).status).toBe(200);
    expect(order().lifecycleStatus).toBe('fulfilled');
  });
});
