import { NextResponse } from 'next/server';
import { readJson, requireSiteOwner } from '@/lib/routeGuard';
import { sendCustomEmail } from '@/lib/email/send';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST { to, siteId, subject, html, text?, marketing? }
export async function POST(req) {
  const { siteId, userId, to, subject, html, text, marketing } = await readJson(req);
  const { user, response } = await requireSiteOwner(req, siteId, userId);
  if (response) return response;
  try {
    return NextResponse.json(await sendCustomEmail({ to, subject, html, text, marketing, siteId, userId: user.uid, userEmail: user.email }));
  } catch (e) {
    return emailFailure(e);
  }
}
