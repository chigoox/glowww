// How many emails a day each plan may send. Days run midnight to midnight UTC.
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../firebaseAdmin';
import { getUserSubscription } from '../subscriptions';
import { EmailError } from './error';

const UNLIMITED = -1;
const DAILY_LIMITS = { free: 50, pro: 1000, business: 5000, admin: UNLIMITED };

export function getDailyLimit(tier) {
  return DAILY_LIMITS[tier] || DAILY_LIMITS.free;
}

const today = () => new Date().toISOString().slice(0, 10);
const usageRef = (userId) => adminDb.collection('emailQuotaUsage').doc(`${userId}_${today()}`);

async function planOf(userId) {
  const { tier } = await getUserSubscription(userId);
  return { tier, limit: getDailyLimit(tier) };
}

/**
 * Counts one email before it goes out, or refuses it at the limit.
 * Returns a function that gives the email back if it could not be sent.
 */
export async function reserveSend(userId) {
  const { tier, limit } = await planOf(userId);
  const ref = usageRef(userId);
  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const used = snap.exists ? snap.data().count || 0 : 0;
    if (limit !== UNLIMITED && used >= limit) {
      throw new EmailError(429, `You have sent all ${limit} emails the ${tier} plan allows today`);
    }
    tx.set(ref, { userId, date: today(), count: used + 1, lastUpdated: new Date() }, { merge: true });
  });
  return () => ref.set({ count: FieldValue.increment(-1) }, { merge: true });
}

export async function getQuotaStatus(userId) {
  const { tier, limit } = await planOf(userId);
  const snap = await usageRef(userId).get();
  const midnight = new Date();
  midnight.setUTCHours(24, 0, 0, 0);
  return { usage: snap.exists ? snap.data().count || 0 : 0, limit, tier, resetTime: midnight.toISOString() };
}
