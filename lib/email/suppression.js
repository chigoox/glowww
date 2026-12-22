// People who asked not to get marketing email.
// Collection: emailSuppression (fields: email, scope, reason, createdAt)
// Token format: base64url(email|scope|ts|hmac)

import crypto from 'crypto';
import { db } from '../firebaseAdmin';
import { EmailError } from './error';
import { sameSecret } from './webhookAuth';

const suppressions = () => db.collection('emailSuppression');
const TOKEN_LIFE_MS = 30 * 24 * 60 * 60 * 1000;

export const PLATFORM_SCOPE = 'platform-mkt';
const accountScope = (userId) => `site:${userId}/`;
export const siteScope = (userId, siteId) => `${accountScope(userId)}${siteId}`;
export const isScopeOf = (scope, userId) => typeof scope === 'string' && scope.startsWith(accountScope(userId));

function hmac(payload) {
  const secret = process.env.EMAIL_UNSUB_HMAC_SECRET || (process.env.NODE_ENV === 'production' ? null : 'dev-secret');
  if (!secret) throw new EmailError(503, 'EMAIL_UNSUB_HMAC_SECRET is not set, so unsubscribe links cannot be made');
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function createUnsubToken({ email, scope }) {
  const base = `${email}|${scope}|${Date.now()}`;
  return Buffer.from(`${base}|${hmac(base)}`).toString('base64url');
}

export function parseUnsubToken(token) {
  try {
    const [email, scope, ts, sig] = Buffer.from(token, 'base64url').toString().split('|');
    if (!email || !scope || !ts || !sameSecret(sig, hmac(`${email}|${scope}|${ts}`))) return null;
    return Date.now() - Number(ts) > TOKEN_LIFE_MS ? null : { email, scope };
  } catch {
    return null;
  }
}

async function isListed(email, scope) {
  const snap = await suppressions().where('email', '==', email.toLowerCase()).where('scope', '==', scope).limit(1).get();
  return !snap.empty;
}

export async function addSuppression({ email, scope, reason = 'unsubscribe', ...details }) {
  if (await isListed(email, scope)) return;
  await suppressions().add({ ...details, email: email.toLowerCase(), scope, reason, createdAt: new Date() });
}

export async function isSuppressed({ email, userId, siteId }) {
  if (!siteId) return isListed(email, PLATFORM_SCOPE);
  // People who unsubscribed before accounts were part of the scope still count.
  return (await isListed(email, siteScope(userId, siteId))) || isListed(email, `site:${siteId}`);
}
