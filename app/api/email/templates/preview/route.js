import { NextResponse } from 'next/server';
import { readJson, requireSiteOwner } from '@/lib/routeGuard';
import { assertTemplateData } from '@/lib/email/registry';
import { resolveBranding } from '@/lib/email/branding';
import { siteTemplate, writeTemplate } from '@/lib/email/send';
import { EmailError, emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST { templateKey, data, siteId }
export async function POST(req) {
  const { templateKey, data, siteId } = await readJson(req);
  const { user, response } = await requireSiteOwner(req, siteId);
  if (response) return response;
  try {
    const def = siteTemplate(templateKey);
    try {
      assertTemplateData(def, data || {});
    } catch (e) {
      throw new EmailError(400, e.message);
    }
    const branding = await resolveBranding({ siteId, userId: user.uid, userEmail: user.email });
    return NextResponse.json({ ok: true, ...(await writeTemplate(def, { branding, data: data || {}, to: 'preview@example.com' })) });
  } catch (e) {
    return emailFailure(e);
  }
}
