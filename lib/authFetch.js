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
