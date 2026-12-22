import { NextResponse } from 'next/server';
import { readJson, refuse, requireUser } from '@/lib/routeGuard';
import { sendEmail } from '@/lib/email/send';
import { ownRecord } from '@/lib/email/records';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST { messageId } -> send a template email again
export async function POST(req) {
  const { messageId } = await readJson(req);
  const { user, response } = await requireUser(req);
  if (response) return response;
  try {
    const message = await ownRecord('emailMessages', messageId, user);
    if (!message) return refuse('NOT_FOUND', 'Email not found');
    const { to, templateKey, data, siteId, subject } = message.data();
    if (templateKey?.startsWith('custom')) return refuse('BAD_REQUEST', 'Emails you wrote yourself are not kept, so please write it again');
    return NextResponse.json(await sendEmail({ to, templateKey, data: data || {}, siteId, overrideSubject: subject, userId: user.uid, userEmail: user.email }));
  } catch (e) {
    return emailFailure(e);
  }
}
