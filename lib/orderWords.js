// How an order reads to the people it concerns. No server code, so our own
// screens can use it too.
export const orderNumber = (id) => String(id).slice(-6).toUpperCase();

// In the order a seller works through them.
export const ORDER_STATES = {
  paid: 'Paid',
  fulfilled: 'Done',
  refunded: 'Refunded',
  pending: 'Not paid yet',
  processing: 'Waiting for the bank',
  expired: 'Never paid',
  canceled: 'Canceled'
};

export const buyerOf = ({ customer, shipping }) => customer?.name || shipping?.name || customer?.email || 'Someone';

const variantOf = ({ options }) => (Array.isArray(options) ? options.map(({ value }) => value).filter(Boolean).join(', ') : '');

export const lineName = (line) => [line.name || 'Product', variantOf(line)].filter(Boolean).join(', ');

const countries = new Intl.DisplayNames('en', { type: 'region' });
export function countryName(code) {
  try { return countries.of(code); } catch { return code; }
}

// Stripe's { name, address } as the lines of an address label.
export function deliveryLines(shipping) {
  const { line1, line2, city, state, postal_code: postcode, country } = shipping?.address || {};
  const town = [[city, state].filter(Boolean).join(', '), postcode].filter(Boolean).join(' ');
  return [shipping?.name, line1, line2, town, country && countryName(country)].filter(Boolean);
}
