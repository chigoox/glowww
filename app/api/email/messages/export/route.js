import { adminDb } from '@/lib/firebaseAdmin';
import { requireSiteOwner } from '@/lib/routeGuard';
import { ownOnly, plain } from '@/lib/email/records';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COLUMNS = ['id', 'to', 'subject', 'templateKey', 'status', 'sentAt', 'opens', 'clicks'];

// GET /api/email/messages/export?siteId=...&limit=1000&status=...&template=...&to=...&from=ISO&toDate=ISO
export async function GET(req) {
  const params = new URL(req.url).searchParams;
  const siteId = params.get('siteId');
  const { user, response } = await requireSiteOwner(req, siteId);
  if (response) return response;
  try {
    const limit = Math.min(Math.max(Number(params.get('limit')) || 1000, 1), 5000);
    let q = adminDb.collection('emailMessages').where('siteId', '==', siteId).orderBy('createdAt', 'desc');
    for (const [param, field] of [['status', 'status'], ['template', 'templateKey'], ['to', 'to']]) {
      if (params.get(param)) q = q.where(field, '==', params.get(param));
    }
    if (params.get('from')) q = q.where('createdAt', '>=', new Date(params.get('from')));
    if (params.get('toDate')) q = q.where('createdAt', '<=', new Date(params.get('toDate')));
    const rows = ownOnly(await q.limit(limit).get(), user).docs.map(plain)
      .map((m) => [m.id, m.to, quote(m.subject), m.templateKey || '', m.status, m.createdAt || '', m.opensCount || 0, m.clicksCount || 0]);
    return new Response([COLUMNS, ...rows].map((row) => row.join(',')).join('\n'), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="emails.csv"' }
    });
  } catch (e) {
    return emailFailure(e);
  }
}

const quote = (text) => `"${(text || '').replace(/"/g, '""')}"`;
