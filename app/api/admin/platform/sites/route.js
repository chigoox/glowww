import { NextResponse } from 'next/server';
import { isDocId, refuse, refused, requireAdmin } from '@/lib/routeGuard';
import { everySite, everyUser } from '@/lib/platformNumbers';
import { platformFailure } from '@/lib/platformFailure';
import { deleteSite } from '@/lib/siteRecords';

export async function GET(request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  try {
    const sites = await everySite(await everyUser());
    sites.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return NextResponse.json({ ok: true, sites });
  } catch (error) {
    return platformFailure('The sites could not be loaded', error);
  }
}

// DELETE /api/admin/platform/sites?userId=…&siteId=…
export async function DELETE(request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  const params = new URL(request.url).searchParams;
  const [userId, siteId] = [params.get('userId'), params.get('siteId')];
  if (!isDocId(userId) || !isDocId(siteId)) return refuse('BAD_REQUEST', 'Choose a site to delete');
  try {
    await deleteSite(userId, siteId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refused(error);
  }
}
