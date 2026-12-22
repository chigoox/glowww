import { NextResponse } from 'next/server';
import { refuse, requireUser } from '@/lib/routeGuard';
import { getTemplateDefinition } from '@/lib/email/registry';
import { resolveBranding, getPlatformBranding } from '@/lib/email/branding';
import { writeTemplate } from '@/lib/email/send';
import { ownRecord, plain } from '@/lib/email/records';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const { user, response } = await requireUser(req);
  if (response) return response;
  try {
    const { id } = await params;
    const message = await ownRecord('emailMessages', id, user);
    if (!message) return refuse('NOT_FOUND', 'Email not found');
    return NextResponse.json({ ok: true, message: plain(message), rendered: await redraw(message.data(), user) });
  } catch (e) {
    return emailFailure(e);
  }
}

// What a template email looked like. Emails people wrote themselves are not kept.
async function redraw({ templateKey, siteId, data, to }, user) {
  const def = getTemplateDefinition(templateKey);
  if (!def) return null;
  try {
    const branding = await resolveBranding({ siteId, userId: user.uid, userEmail: user.email });
    const { html, text } = await writeTemplate(def, { branding: branding || getPlatformBranding(), data: data || {}, to });
    return { html, text };
  } catch (e) {
    return { error: e.message };
  }
}
