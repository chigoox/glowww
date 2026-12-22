import { planOf } from '@/lib/subscriptions';

// What the screens know about the person signed in: their login plus their account.
export function describeUser(login, account) {
  const { tier } = planOf(account || {});
  return {
    ...login,
    // Copying a login drops its methods, and these two are needed.
    getIdToken: (refresh) => login.getIdToken(refresh),
    getIdTokenResult: (refresh) => login.getIdTokenResult(refresh),
    username: account?.username,
    fullName: account?.fullName,
    subscriptionTier: tier,
    isAdmin: tier === 'admin' || account?.isAdmin === true,
    subscription: { status: 'active', ...account?.subscription, plan: tier, tier }
  };
}

const SHOWN = ['uid', 'username', 'fullName', 'subscriptionTier', 'isAdmin', 'subscription'];
const shown = (user) => JSON.stringify(SHOWN.map((field) => user[field]));

// The account record changes often (storage used, editor settings). Screens reload
// when the person changes, so hand them a new one only when there is news.
export const keepSame = (before, next) => (before && next && shown(before) === shown(next) ? before : next);
