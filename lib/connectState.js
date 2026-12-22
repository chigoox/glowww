// The `state` carried through a payout-account sign-up (Stripe, PayPal).
//
// It names who started the sign-up, so it is signed and expires. It is also tied
// to the browser that started it with a cookie: otherwise someone could send a
// seller their own link and collect that seller's payout account.
import crypto from 'crypto';

const LIFETIME_SECONDS = 2 * 60 * 60;
const HOME = '/dashboard';

const cookieName = (provider) => `connect_nonce_${provider}`;

function signingKey() {
  const secret = process.env.OAUTH_STATE_SECRET
    || process.env.STRIPE_SECRET_KEY
    || process.env.PAYPAL_CLIENT_SECRET
    || process.env.FIREBASE_PRIVATE_KEY;
  return secret ? crypto.createHmac('sha256', secret).update('connect-state-v1').digest() : null;
}

const sign = (key, payload) => crypto.createHmac('sha256', key).update(payload).digest('base64url');

function sameText(a, b) {
  const [x, y] = [Buffer.from(String(a)), Buffer.from(String(b))];
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Only ever send people back to a page on this site.
function localPath(returnUrl, origin) {
  if (typeof returnUrl !== 'string' || !/^(\/|https?:)/i.test(returnUrl)) return HOME;
  try {
    const url = new URL(returnUrl, origin);
    return url.origin === origin ? `${url.pathname}${url.search}` : HOME;
  } catch {
    return HOME;
  }
}

function readCookie(request, name) {
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return null;
}

export function createConnectState({ request, provider, uid, returnUrl }) {
  const key = signingKey();
  if (!key) throw new Error('Set OAUTH_STATE_SECRET to connect a payout account');

  const { origin, protocol } = new URL(request.url);
  const nonce = crypto.randomBytes(16).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    provider,
    uid,
    returnPath: localPath(returnUrl, origin),
    nonce,
    expires: Math.floor(Date.now() / 1000) + LIFETIME_SECONDS
  })).toString('base64url');

  return {
    state: `${payload}.${sign(key, payload)}`,
    setCookie: [
      `${cookieName(provider)}=${nonce}`,
      'Path=/api/connect',
      `Max-Age=${LIFETIME_SECONDS}`,
      'HttpOnly',
      'SameSite=Lax',
      ...(protocol === 'https:' ? ['Secure'] : [])
    ].join('; ')
  };
}

export function readConnectState({ request, provider, state }) {
  const key = signingKey();
  const [payload, signature] = String(state || '').split('.');
  if (!key || !payload || !signature || !sameText(signature, sign(key, payload))) return null;

  const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
  if (data.provider !== provider || data.expires < Date.now() / 1000) return null;

  const nonce = readCookie(request, cookieName(provider));
  if (!nonce || !sameText(nonce, data.nonce)) return null;
  return { uid: data.uid, returnPath: data.returnPath };
}

export function withQuery(path, params) {
  const [pathname, search] = path.split('?');
  const query = new URLSearchParams(search);
  for (const [name, value] of Object.entries(params)) query.set(name, value);
  return `${pathname}?${query}`;
}
