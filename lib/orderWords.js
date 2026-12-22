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

const variantOf = ({ options }) => (Array.isArray(options) ? options.map(({ value }) => value).filter(Boolean).join(', ') : '');

export const lineName = (line) => [line.name || 'Product', variantOf(line)].filter(Boolean).join(', ');
