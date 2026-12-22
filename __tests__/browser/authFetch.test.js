jest.mock('@/lib/firebase', () => ({ auth: { currentUser: null, authStateReady: async () => {} } }));

const { auth } = require('@/lib/firebase');
const { authFetch } = require('@/lib/authFetch');

const sent = () => {
  const [url, options] = global.fetch.mock.calls[0];
  return { url, options, headers: new Headers(options.headers) };
};

beforeEach(() => {
  global.fetch = jest.fn(async () => new Response('{}'));
  auth.currentUser = { getIdToken: async () => 'token-ann' };
  auth.authStateReady = async () => {};
});

it('sends the login of the person signed in, with everything else unchanged', async () => {
  await authFetch('/api/x', { method: 'POST', body: '{"a":1}', headers: { 'Content-Type': 'application/json' } });
  expect(sent()).toMatchObject({ url: '/api/x', options: { method: 'POST', body: '{"a":1}' } });
  expect(sent().headers.get('authorization')).toBe('Bearer token-ann');
  expect(sent().headers.get('content-type')).toBe('application/json');
});

it('waits for the saved login to load after a page refresh', async () => {
  const user = auth.currentUser;
  auth.currentUser = null;
  auth.authStateReady = async () => { auth.currentUser = user; };
  await authFetch('/api/x');
  expect(sent().headers.get('authorization')).toBe('Bearer token-ann');
});

it('still asks when nobody is signed in, and lets the server refuse', async () => {
  auth.currentUser = null;
  await authFetch('/api/x');
  expect(sent().headers.has('authorization')).toBe(false);
});

it.each(['https://evil.test/api/x', '//evil.test/api/x', 'api/x'])('never sends the login to %s', async (url) => {
  await expect(authFetch(url)).rejects.toThrow('own API');
  expect(global.fetch).not.toHaveBeenCalled();
});
