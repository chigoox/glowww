import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { readJson, requireSiteOwner } from '@/lib/routeGuard';
import { withIdempotency } from '@/lib/idempotency';
import { sendEmail } from '@/lib/email/send';
import { sameSecret } from '@/lib/email/webhookAuth';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST { to, templateKey, data?, siteId, overrideSubject? }
// A business sends its shop templates by being signed in. Our own servers send
// account emails with the x-email-internal-key header, and may also set
// { userId, replyTo } and leave out siteId.
export async function POST(req) {
  const body = await readJson(req);
  const internal = sameSecret(req.headers.get('x-email-internal-key'), process.env.EMAIL_INTERNAL_API_KEY);
  let sender;
  if (internal) {
    sender = { platform: true, userId: body.userId, replyTo: body.replyTo };
  } else {
    const { user, response } = await requireSiteOwner(req, body.siteId, body.userId);
    if (response) return response;
    sender = { userId: user.uid, userEmail: user.email };
  }
  const { to, templateKey, data, siteId, overrideSubject } = body;
  try {
    const { payload } = await withIdempotency(
      adminDb,
      requestKey(internal ? 'platform' : sender.userId, req.headers.get('idempotency-key')),
      () => sendEmail({ ...sender, to, templateKey, data, siteId, overrideSubject })
    );
    return NextResponse.json(payload, { status: payload.pending ? 409 : 200 });
  } catch (e) {
    return emailFailure(e);
  }
}

// Kept apart per sender, so one person's key can never return another's email.
function requestKey(sender, key) {
  return key && `email_${crypto.createHash('sha256').update(`${sender}|${key}`).digest('hex')}`;
}
