import { auth } from '@/lib/firebase';

// fetch() for our own private API routes: adds the login of the person signed in.
export async function authFetch(url, options = {}) {
  if (!url.startsWith('/api/')) throw new Error('authFetch is only for our own API');
  await auth.authStateReady();
  const token = await auth.currentUser?.getIdToken();
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(url, { ...options, headers });
}

// Asks one of our routes to do something. Gives back the answer, or throws with
// the server's own words so a screen can show them.
export async function askServer(method, url, body) {
  const response = await authFetch(url, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  });
  const answer = await response.json().catch(() => ({}));
  if (response.ok && answer.ok !== false) return answer;
  throw Object.assign(new Error(typeof answer.error === 'string' ? answer.error : 'Something went wrong. Please try again.'), { code: answer.code });
}
