// Where Boox, the booking app, lives. Safe to use in the browser.
export const BOOX_URL = (process.env.NEXT_PUBLIC_BOOX_URL || 'https://boox.ed5enterprise.com').replace(/\/+$/, '');
const HOSTS = [new URL(BOOX_URL).host, 'boox.ed5enterprise.com', 'booxlit.com', 'www.booxlit.com'];

export const bookingPage = (business) => `${BOOX_URL}/${encodeURIComponent(business)}/Booking`;

// The name a business has on Boox, from the name itself or a link to its page there.
export function booxNameIn(typed) {
  const said = String(typed ?? '').trim();
  if (!said.includes('/')) return said.replace(/^@/, '');
  try {
    const { host, pathname } = new URL(/^https?:\/\//i.test(said) ? said : `https://${said}`);
    return HOSTS.includes(host.toLowerCase()) ? decodeURIComponent(pathname.split('/')[1]) : '';
  } catch {
    return '';
  }
}

// Boox only lets these addresses show its booking page inside their own. Anywhere else it
// has to be a plain link. This matches `frame-ancestors` in Boox's next.config.mjs.
const FRAMED_BY = /^https:\/\/([a-z\d-]+\.)+ed5enterprise\.com$|^http:\/\/localhost:300[01]$/i;
// Off for now: a booking ends by paying a deposit, Boox sends its own window to Stripe for that,
// and Stripe's page won't open inside another. See docs/boox-changes-needed.md.
const PAYS_FROM_HERE = process.env.NEXT_PUBLIC_BOOX_IN_PAGE === '1';
export const opensHere = (origin, paysFromHere = PAYS_FROM_HERE) => paysFromHere && FRAMED_BY.test(origin);

// Where the editor asks our own server about a business.
export const booxAnswerAt = (business) => `/api/boox?business=${encodeURIComponent(business)}`;
