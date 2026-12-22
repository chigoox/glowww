import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { isDocId, requireSiteOwner } from '@/lib/routeGuard';
import { ownOnly, plain } from '@/lib/email/records';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/email/messages?siteId=...&template=...&status=...&to=...&from=ISO&toDate=ISO&cursor=...&limit=20
export async function GET(req) {
  const params = new URL(req.url).searchParams;
  const siteId = params.get('siteId');
  const { user, response } = await requireSiteOwner(req, siteId);
  if (response) return response;
  try {
    const limit = Math.min(Math.max(Number(params.get('limit')) || 20, 1), 100);
    const messages = adminDb.collection('emailMessages');
    let q = messages.orderBy('createdAt', 'desc').where('siteId', '==', siteId);
    for (const [param, field] of [['template', 'templateKey'], ['status', 'status'], ['to', 'to']]) {
      if (params.get(param)) q = q.where(field, '==', params.get(param));
    }
    if (params.get('from')) q = q.where('createdAt', '>=', new Date(params.get('from')));
    if (params.get('toDate')) q = q.where('createdAt', '<=', new Date(params.get('toDate')));
    const cursor = params.get('cursor');
    if (isDocId(cursor)) {
      const last = await messages.doc(cursor).get();
      if (last.exists) q = q.startAfter(last);
    }

    // One extra tells us whether there is another page.
    const found = await q.limit(limit + 1).get();
    const page = found.docs.slice(0, limit);
    return NextResponse.json({
      ok: true,
      messages: ownOnly({ docs: page }, user).docs.map(plain),
      nextCursor: found.docs.length > limit ? page[page.length - 1].id : null
    });
  } catch (e) {
    return emailFailure(e);
  }
}
