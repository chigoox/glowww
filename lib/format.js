// How numbers, money and dates read on our own screens.

// `amount` is in the currency's smallest unit, the way Stripe and our orders keep it.
export function money(amount, currency = 'USD') {
  try {
    const format = new Intl.NumberFormat('en-US', { style: 'currency', currency });
    return format.format(amount / 10 ** format.resolvedOptions().maximumFractionDigits);
  } catch {
    return (amount / 100).toFixed(2);
  }
}

// Totals kept per currency: { USD: 1000, EUR: 250 }.
export const moneyList = (totals) => Object.entries(totals).map(([currency, amount]) => money(amount, currency)).join(' + ') || money(0);

const short = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

// `null` means nothing is counting, which is not the same as zero.
export const count = (number) => (number == null ? 'Not set up' : short.format(number));

export function shortDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value ?? NaN);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
