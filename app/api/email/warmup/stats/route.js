import { NextResponse } from 'next/server';
import { requireSiteOwner } from '@/lib/routeGuard';
import { getWarmupStats } from '@/lib/email/warmup';
import { senderHost } from '@/lib/email/send';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/email/warmup/stats?siteId=... -> how much our sending address has sent today
export async function GET(req) {
  const { response } = await requireSiteOwner(req, new URL(req.url).searchParams.get('siteId'));
  if (response) return response;
  try {
    const domain = senderHost();
    return NextResponse.json({ ok: true, domain, ...(await getWarmupStats({ domain })) });
  } catch (e) {
    return emailFailure(e);
  }
}
