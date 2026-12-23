// DELETE: remove domain from Firestore and Vercel
import { NextResponse } from 'next/server';
import { cleanDomain } from '@/lib/customDomains';
import { removeDomain, getDomain } from '@/lib/domains';
import { readJson, refuse, requireSiteOwner } from '@/lib/routeGuard';
import { updateSite } from '@/lib/sites';
import { detachDomain } from '@/lib/vercelDomains';
import { db, doc, getDoc, deleteDoc } from '@/lib/serverFirestore';

export const runtime = 'nodejs';

export async function DELETE(req, { params }) {
  try {
    const body = await readJson(req);
    const { user, site, response } = await requireSiteOwner(req, body.siteId, body.userId);
    if (response) return response;
    const domain = cleanDomain((await params).domain);
    if (!domain || !(await getDomain(user.uid, site.id, domain))) return refuse('NOT_FOUND', 'Domain not found');

    // Anyone can list a domain on their site; only the site it points at may
    // disconnect it.
    const mappingRef = doc(db, 'domains', domain);
    const mapping = (await getDoc(mappingRef)).data();
    if (mapping?.userId === user.uid && mapping.siteId === site.id) {
      await detachDomain(domain);
      await deleteDoc(mappingRef);
    }
    await removeDomain(user.uid, site.id, domain);
    // Search engines are sent to the site's main domain, so it can't be a dead one.
    if (site.customDomain === domain) await updateSite(user.uid, site.id, { customDomain: null });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
