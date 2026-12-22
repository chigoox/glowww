import { NextResponse } from 'next/server';
import { readJson, refuse, requireSiteOwner } from '@/lib/routeGuard';
import { rateLimit } from '@/lib/rateLimit';
import { sendCustomEmail, sendEmail } from '@/lib/email/send';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/email/test-send -> try an email on yourself, outside the daily limit
// Body (template mode): { mode:'template', templateKey, siteId, data?, subjectOverride? }
// Body (custom mode): { mode:'custom', siteId, subject, html, text? }
export async function POST(req) {
  const { mode = 'template', siteId, templateKey, data, subjectOverride, subject, html, text } = await readJson(req);
  const { user, response } = await requireSiteOwner(req, siteId);
  if (response) return response;
  if (!['template', 'custom'].includes(mode)) return refuse('BAD_REQUEST', 'Unknown mode');
  if (!user.email) return refuse('BAD_REQUEST', 'Your account has no email address to send a test to');
  try {
    const { error } = await rateLimit({ keyParts: ['email-test', user.uid], limit: 20, windowMs: 60 * 60 * 1000 });
    if (error) return NextResponse.json({ ok: false, error: 'You have sent a lot of tests this hour. Please try again later.' }, { status: 429 });
    const sender = { to: user.email, siteId, userId: user.uid, userEmail: user.email, isTest: true };
    const sent = mode === 'template'
      ? await sendEmail({ ...sender, templateKey, data, overrideSubject: subjectOverride })
      : await sendCustomEmail({ ...sender, subject, html, text });
    return NextResponse.json({ ...sent, test: true });
  } catch (e) {
    return emailFailure(e);
  }
}
