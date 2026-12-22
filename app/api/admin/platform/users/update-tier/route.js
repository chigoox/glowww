import { adminAuth, adminDb } from '@/lib/firebaseAdmin';
import { platformFailure } from '@/lib/platformFailure';
import { isDocId, readJson, refuse, requireAdmin } from '@/lib/routeGuard';

const PLANS = ['free', 'pro', 'business', 'admin'];

// Everything on a login that means "admin" is taken off, then put back only for
// the admin plan. Whatever else is on it stays.
function claimsFor(plan, { admin, platformAdmin, isAdmin, role, roles, ...others } = {}) {
  return {
    ...others,
    ...(role && role !== 'admin' ? { role } : {}),
    ...(Array.isArray(roles) ? { roles: roles.filter((r) => r !== 'admin') } : {}),
    ...(plan === 'admin' ? { admin: true, platformAdmin: true } : {}),
    tier: plan,
    subscriptionTier: plan
  };
}

// POST { userId, newTier }
export async function POST(request) {
  const { user, response } = await requireAdmin(request);
  if (response) return response;
  const { userId, newTier: plan } = await readJson(request);
  if (!isDocId(userId)) return refuse('BAD_REQUEST', 'Choose a person');
  if (!PLANS.includes(plan)) return refuse('BAD_REQUEST', 'Choose a plan');
  if (userId === user.uid && plan !== 'admin') {
    return refuse('FORBIDDEN_SELF', 'You would lose this page. Ask another admin to change your plan.');
  }
  try {
    const account = adminDb.collection('users').doc(userId);
    if (!(await account.get()).exists) return refuse('NOT_FOUND', 'That account is no longer there');
    // The login goes first: a plan that says "free" on a login that still says
    // "admin" would look finished and not be.
    const login = await adminAuth.getUser(userId).catch((error) => {
      if (error.code === 'auth/user-not-found') return null; // nothing to sign in with, so nothing to change
      throw error;
    });
    if (login) await adminAuth.setCustomUserClaims(userId, claimsFor(plan, login.customClaims));
    await account.update({
      tier: plan,
      subscriptionTier: plan,
      'subscription.plan': plan,
      isAdmin: plan === 'admin',
      tierUpdatedAt: new Date(),
      tierUpdatedBy: user.uid
    });
    return Response.json({ ok: true });
  } catch (error) {
    return platformFailure('The plan could not be changed', error);
  }
}
