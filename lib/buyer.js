// Who is buying: someone signed in, or a visitor without an account. A visitor
// is known only by the random id we give their order, so whoever holds that id
// may pay for the order or drop it, and nothing else.
import { randomUUID } from 'crypto';
import { addressOf, slowDown } from '@/lib/accounts';
import { requireUser } from '@/lib/routeGuard';

const GUEST_ID = /^guest_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const guest = (uid) => ({ user: { uid, roles: [], guest: true } });

export async function newBuyer(request, claimedUserId) {
  if (claimedUserId || request.headers.get('authorization')) return requireUser(request, claimedUserId || undefined);
  await slowDown('guest_order', [addressOf(request)], 20, 10);
  return guest(`guest_${randomUUID()}`);
}

export const knownBuyer = async (request, guestId) => (
  typeof guestId === 'string' && GUEST_ID.test(guestId) ? guest(guestId) : requireUser(request)
);
