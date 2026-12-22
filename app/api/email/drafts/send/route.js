import { NextResponse } from 'next/server';
import { readJson, refuse, requireUser } from '@/lib/routeGuard';
import { sendCustomEmail, sendEmail } from '@/lib/email/send';
import { ownRecord } from '@/lib/email/records';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST { id } -> send draft then delete it
export async function POST(req) {
  const { id } = await readJson(req);
  const { user, response } = await requireUser(req);
  if (response) return response;
  try {
    const draft = await ownRecord('emailDrafts', id, user);
    if (!draft) return refuse('NOT_FOUND', 'Draft not found');
    const { siteId, to, subject, body, mode, templateKey, marketing } = draft.data();
    const sender = { to, siteId, userId: user.uid, userEmail: user.email };
    const sent = mode === 'template'
      ? await sendEmail({ ...sender, templateKey, overrideSubject: subject })
      : await sendCustomEmail({ ...sender, subject, html: body, marketing });
    await draft.ref.delete();
    return NextResponse.json(sent);
  } catch (e) {
    return emailFailure(e);
  }
}
