// In-memory stand-in for the Stripe client. It records what was asked of it in
// `stripeState.calls` and answers from the customers, subscriptions and so on
// that a test puts in `stripeState`.

export const stripeState = {};

export function resetStripe(over = {}) {
  Object.assign(stripeState, {
    calls: [], customers: {}, subscriptions: {}, accounts: {}, prices: {}, sessions: [], oauth: {}, nextId: 1, down: false, failure: null, movements: [], onRefund: null
  }, over);
}
resetStripe();

const missing = (kind, id) => Object.assign(new Error(`No such ${kind}: '${id}'`), { code: 'resource_missing', statusCode: 404 });

export default class FakeStripe {
  constructor(key) {
    const record = (name, args) => stripeState.calls.push({ name, args, key });
    const id = (prefix) => `${prefix}_new_${stripeState.nextId++}`;
    const find = (kind, table, key2) => {
      if (!stripeState[table][key2]) throw missing(kind, key2);
      return { id: key2, ...stripeState[table][key2] };
    };
    const working = () => { if (stripeState.failure) throw stripeState.failure; };
    const change = (table, key2, data) => {
      const { metadata, ...rest } = data;
      stripeState[table][key2] = {
        ...stripeState[table][key2], ...rest,
        metadata: { ...stripeState[table][key2].metadata, ...metadata }
      };
    };

    this.customers = {
      list: async (params) => {
        record('customers.list', params);
        const data = Object.entries(stripeState.customers)
          .map(([key2, value]) => ({ id: key2, metadata: {}, ...value }))
          .filter((c) => !params.email || c.email === params.email);
        return { data: data.slice(0, params.limit || 10), has_more: false };
      },
      retrieve: async (key2) => ({ metadata: {}, ...find('customer', 'customers', key2) }),
      create: async (params) => {
        record('customers.create', params);
        const key2 = id('cus');
        stripeState.customers[key2] = { metadata: {}, ...params };
        return find('customer', 'customers', key2);
      },
      update: async (key2, params) => {
        record('customers.update', { id: key2, ...params });
        find('customer', 'customers', key2);
        change('customers', key2, params);
        return find('customer', 'customers', key2);
      }
    };
    this.subscriptions = {
      list: async (params) => {
        record('subscriptions.list', params);
        const data = Object.entries(stripeState.subscriptions)
          .map(([key2, value]) => ({ id: key2, metadata: {}, ...value }))
          .filter((s) => s.customer === params.customer)
          .filter((s) => !params.status || params.status === 'all' || s.status === params.status);
        return { data };
      },
      retrieve: async (key2) => ({ metadata: {}, ...find('subscription', 'subscriptions', key2) }),
      update: async (key2, params) => {
        record('subscriptions.update', { id: key2, ...params });
        find('subscription', 'subscriptions', key2);
        const { items, ...rest } = params;
        change('subscriptions', key2, rest);
        return find('subscription', 'subscriptions', key2);
      }
    };
    this.accounts = {
      retrieve: async (key2) => find('account', 'accounts', key2),
      createLoginLink: async (key2) => {
        record('accounts.createLoginLink', { id: key2 });
        return { url: `https://connect.stripe.test/login/${key2}` };
      }
    };
    this.balance = { retrieve: async (options) => {
      record('balance.retrieve', options);
      return { available: [{ amount: 1000, currency: 'usd' }], pending: [{ amount: 200, currency: 'usd' }] };
    } };
    this.balanceTransactions = { list: (params, options) => {
      record('balanceTransactions.list', { ...params, ...options });
      if (stripeState.down) throw new Error('Stripe is down');
      if (params.limit > 100) throw Object.assign(new Error('Invalid integer: limit must be 100 or less'), { statusCode: 400 });
      const data = stripeState.movements.filter(({ created }) => created >= (params.created?.gte || 0));
      return { autoPagingToArray: async ({ limit }) => data.slice(0, limit) };
    } };
    this.charges = { list: async () => ({ data: [] }) };
    this.oauth = {
      token: async (params) => { record('oauth.token', params); return stripeState.oauth[params.code]; },
      deauthorize: async (params) => { record('oauth.deauthorize', params); return {}; }
    };
    this.billingPortal = { sessions: { create: async (params) => {
      record('billingPortal.sessions.create', params);
      return { url: `https://billing.stripe.test/${params.customer}` };
    } } };
    this.setupIntents = { create: async (params) => {
      record('setupIntents.create', params);
      return { client_secret: 'seti_secret' };
    } };
    this.paymentMethods = { attach: async (key2, params) => { record('paymentMethods.attach', { id: key2, ...params }); return {}; } };
    // A payment page is open until it is paid ('complete') or closed ('expired').
    const page = (key2, options) => {
      const found = stripeState.sessions.find((s) => s.id === key2 && s.options?.stripeAccount === options?.stripeAccount);
      if (!found) throw missing('checkout.session', key2);
      return found;
    };
    this.checkout = { sessions: {
      create: async (params, options) => {
        working();
        record('checkout.sessions.create', params);
        const session = { id: id('cs'), params, options, status: 'open' };
        stripeState.sessions.push(session);
        return { id: session.id, url: 'https://checkout.stripe.test/session' };
      },
      retrieve: async (key2, params, options) => ({ id: key2, status: page(key2, options).status }),
      expire: async (key2, params, options) => {
        const found = page(key2, options);
        if (found.status !== 'open') throw Object.assign(new Error('Only Checkout Sessions with a status in ["open"] can be expired'), { statusCode: 400 });
        found.status = 'expired';
        return { id: key2, status: 'expired' };
      }
    } };
    this.coupons = { create: async (params, options) => {
      record('coupons.create', params);
      return { id: id('coupon'), account: options?.stripeAccount };
    } };
    this.refunds = { create: async (params, options) => {
      stripeState.calls.push({ name: 'refunds.create', args: params, options, key });
      await stripeState.onRefund?.(); // Stripe may tell the webhook before it answers
      return { id: id('refund') };
    } };
    this.webhooks = { constructEvent: (body, signature) => {
      if (signature !== 'signed-by-stripe') throw new Error('Invalid signature');
      return JSON.parse(body);
    } };
    this.products = {
      create: async (params) => { working(); record('products.create', params); return { id: id('prod') }; },
      update: async (key2, params) => { working(); record('products.update', { id: key2, ...params }); return { id: key2 }; }
    };
    this.prices = {
      create: async (params) => { record('prices.create', params); return { id: id('price') }; },
      retrieve: async (key2) => find('price', 'prices', key2)
    };
  }
}
