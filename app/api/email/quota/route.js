import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/routeGuard';
import { getQuotaStatus } from '@/lib/email/quotas';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/email/quota -> how much of today's allowance the signed-in person has used
export async function GET(req) {
  const { user, response } = await requireUser(req, new URL(req.url).searchParams.get('userId'));
  if (response) return response;
  try {
    return NextResponse.json({ ok: true, ...(await getQuotaStatus(user.uid)) });
  } catch (e) {
    return emailFailure(e);
  }
}
