// Requests as the routes receive them. Tokens are "token-<uid>", see fakeAuth.

export const ORIGIN = 'https://studio.test';

export function call(path, { method = 'GET', body, as, headers = {} } = {}) {
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: {
      ...(as ? { authorization: `Bearer token-${as}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers
    },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
  });
}

// Accepts "token-<uid>" and answers with the claims registered for that uid.
export function createFakeAuth(claims = {}) {
  return {
    verifyIdToken: async (token) => {
      const uid = token.startsWith('token-') ? token.slice(6) : null;
      if (!uid) throw new Error('Decoding Firebase ID token failed');
      return { uid, email: `${uid}@example.test`, email_verified: true, ...claims[uid] };
    },
    createCustomToken: async (uid) => `custom-${uid}`,
    getUser: async (uid) => ({ uid, customClaims: claims[uid] }),
    setCustomUserClaims: async (uid, next) => { claims[uid] = next; }
  };
}
