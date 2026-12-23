// Who is asking, and may they? Every private API route starts with one of these.
//
//   const body = await readJson(request);
//   const { user, response } = await requireUser(request, body.userId);
//   if (response) return response;
//
// From there on use user.uid. An id sent by the browser is only ever compared
// with the login token, never trusted.
import { adminDb } from '@/lib/firebaseAdmin';
import { requireAuth } from '@/lib/apiAuth';

const STATUS_BY_CODE = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  AUTH_REQUIRED: 401,
  AUTH_INVALID: 401,
  AUTH_UNAVAILABLE: 503,
  PAYPAL_UNAVAILABLE: 501,
  STRIPE_UNAVAILABLE: 502,
  BOOX_AWAY: 502,
  CARD_AWAY: 502,
  CARD_CLOSED: 409,
  USERNAME_INVALID: 400,
  USERNAME_TAKEN: 409,
  SIGN_IN_FAILED: 401,
  SIGN_IN_UNAVAILABLE: 503,
  RATE_LIMITED: 429,
  SUBDOMAIN_TAKEN: 409,
  DECOMPRESS_FAIL: 500
};

export function refuse(code, message) {
  return Response.json(
    { ok: false, error: message, code, errorCode: code },
    { status: STATUS_BY_CODE[code] || 403 }
  );
}

// For work that says no by throwing: `throw no('USERNAME_TAKEN', '…')` deep down,
// `catch (error) { return refused(error); }` in the route.
export const no = (code, message) => Object.assign(new Error(message), { code, refusal: true });

export function refused(error) {
  if (error?.refusal) return refuse(error.code, error.message);
  throw error;
}

// A route that does `work(uid, body)` for whoever is signed in, and turns a refusal into an answer.
export const forOwner = (work) => async (request) => {
  const { user, response } = await requireUser(request);
  if (response) return response;
  try {
    return Response.json({ ok: true, ...await work(user.uid, await readJson(request)) });
  } catch (error) {
    return refused(error);
  }
};

export async function readJson(request) {
  const body = await request.json().catch(() => null);
  return body && typeof body === 'object' && !Array.isArray(body) ? body : {};
}

// Firestore ids arrive from the browser; a slash would point at another record.
export function isDocId(value) {
  return typeof value === 'string' && value.length > 0 && !value.includes('/');
}

export async function requireUser(request, claimedUserId) {
  const { user, error } = await requireAuth(request);
  if (error) return { response: refuse(error.code, error.message) };
  if (claimedUserId && claimedUserId !== user.uid) {
    return { response: refuse('FORBIDDEN_MISMATCH_USER', 'This belongs to another account') };
  }
  return { user };
}

export async function isAdminUser(user) {
  if (user.roles.includes('admin')) return true;
  const snap = await adminDb.collection('users').doc(user.uid).get();
  const data = snap.exists ? snap.data() : {};
  return data.tier === 'admin'
    || data.subscriptionTier === 'admin'
    || data.subscription?.plan === 'admin'
    || data.isAdmin === true;
}

export async function requireAdmin(request) {
  const result = await requireUser(request);
  if (result.response) return result;
  if (!(await isAdminUser(result.user))) {
    return { response: refuse('FORBIDDEN_ADMIN', 'Admin access required') };
  }
  return result;
}

// Someone's own records: them, or an admin helping them.
export async function requireSelfOrAdmin(request, userId) {
  const result = await requireUser(request);
  if (result.response) return result;
  if (userId !== result.user.uid && !(await isAdminUser(result.user))) {
    return { response: refuse('FORBIDDEN_MISMATCH_USER', 'This belongs to another account') };
  }
  return result;
}

export async function requireSiteOwner(request, siteId, claimedUserId) {
  const result = await requireUser(request, claimedUserId);
  if (result.response) return result;
  if (!isDocId(siteId)) return { response: refuse('BAD_REQUEST', 'siteId required') };
  const siteRef = adminDb.collection('users').doc(result.user.uid).collection('sites').doc(siteId);
  const snap = await siteRef.get();
  if (!snap.exists) return { response: refuse('FORBIDDEN_SITE', 'This site belongs to another account') };
  return { user: result.user, site: { ...snap.data(), id: snap.id }, siteRef };
}
