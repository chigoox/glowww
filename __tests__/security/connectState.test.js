import { createConnectState, readConnectState } from '@/lib/connectState';
import { ORIGIN } from '../support/http';

const callback = (cookie) => new Request(`${ORIGIN}/api/connect/stripe/oauth/callback`, { headers: cookie ? { cookie } : {} });
const start = (over = {}) => createConnectState({
  request: new Request(`${ORIGIN}/api/connect/stripe/oauth/start`), provider: 'stripe', uid: 'ann', returnUrl: '/dashboard?tab=pay', ...over
});
const cookieFrom = (setCookie) => setCookie.split(';')[0];

beforeEach(() => {
  process.env.OAUTH_STATE_SECRET = 'test-secret';
});

afterEach(() => {
  jest.useRealTimers();
  delete process.env.OAUTH_STATE_SECRET;
  delete process.env.STRIPE_SECRET_KEY;
});

it('gives back who started the connection and where to return', () => {
  const { state, setCookie } = start();
  expect(readConnectState({ request: callback(cookieFrom(setCookie)), provider: 'stripe', state }))
    .toEqual({ uid: 'ann', returnPath: '/dashboard?tab=pay' });
});

it('refuses a state edited to name somebody else', () => {
  const { state, setCookie } = start();
  const [payload, signature] = state.split('.');
  const edited = { ...JSON.parse(Buffer.from(payload, 'base64url')), uid: 'bob' };
  const forged = `${Buffer.from(JSON.stringify(edited)).toString('base64url')}.${signature}`;
  expect(readConnectState({ request: callback(cookieFrom(setCookie)), provider: 'stripe', state: forged })).toBeNull();
});

it('refuses a link opened in a browser that did not start it', () => {
  const { state } = start();
  expect(readConnectState({ request: callback(), provider: 'stripe', state })).toBeNull();
  expect(readConnectState({ request: callback(cookieFrom(start().setCookie)), provider: 'stripe', state })).toBeNull();
});

it('refuses a state made for another provider', () => {
  const { state, setCookie } = start();
  const cookie = cookieFrom(setCookie).replace('stripe', 'paypal');
  expect(readConnectState({ request: callback(cookie), provider: 'paypal', state })).toBeNull();
});

it('refuses a state older than two hours', () => {
  const { state, setCookie } = start();
  jest.useFakeTimers({ now: Date.now() + 2 * 60 * 60 * 1000 + 1000 });
  expect(readConnectState({ request: callback(cookieFrom(setCookie)), provider: 'stripe', state })).toBeNull();
});

it.each([undefined, null, '', 'x', 'x.y', '{"userId":"ann"}', '.'])('refuses %p', (state) => {
  expect(readConnectState({ request: callback(cookieFrom(start().setCookie)), provider: 'stripe', state })).toBeNull();
});

it.each([
  'https://evil.test/x', '//evil.test', '/\\evil.test', 'javascript:alert(1)', 'dashboard', undefined, 7
])('returns to the dashboard instead of %p', (returnUrl) => {
  const { state, setCookie } = start({ returnUrl });
  expect(readConnectState({ request: callback(cookieFrom(setCookie)), provider: 'stripe', state }).returnPath).toBe('/dashboard');
});

it('accepts a full address on this same site', () => {
  const { state, setCookie } = start({ returnUrl: `${ORIGIN}/dashboard?tab=pay` });
  expect(readConnectState({ request: callback(cookieFrom(setCookie)), provider: 'stripe', state }).returnPath).toBe('/dashboard?tab=pay');
});

it('hides the cookie from scripts and from other sites', () => {
  const { setCookie } = start();
  for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/api/connect']) expect(setCookie).toContain(part);
});

it('signs with an existing server secret when there is no dedicated one', () => {
  delete process.env.OAUTH_STATE_SECRET;
  process.env.STRIPE_SECRET_KEY = 'sk_test_x';
  const { state, setCookie } = start();
  expect(readConnectState({ request: callback(cookieFrom(setCookie)), provider: 'stripe', state }).uid).toBe('ann');
});

it('will not issue or accept a state without any server secret', () => {
  const { state, setCookie } = start();
  delete process.env.OAUTH_STATE_SECRET;
  expect(() => start()).toThrow(/OAUTH_STATE_SECRET/);
  expect(readConnectState({ request: callback(cookieFrom(setCookie)), provider: 'stripe', state })).toBeNull();
});
