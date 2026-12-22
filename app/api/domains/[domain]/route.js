// DELETE: remove domain from Firestore and Vercel
import { NextResponse } from 'next/server';
import { cleanDomain } from '@/lib/customDomains';
import { removeDomain, getDomain } from '@/lib/domains';
import { readJson, refuse, requireSiteOwner } from '@/lib/routeGuard';
import { db, doc, getDoc, deleteDoc } from '@/lib/serverFirestore';

export const runtime = 'nodejs';

const VERCEL_PROJECT_ID = process.env.VERCEL_PROJECT_ID;
const VERCEL_TOKEN = process.env.VERCEL_TOKEN;
const VERCEL_TEAM_ID = process.env.VERCEL_TEAM_ID;

async function removeFromVercel(domain) {
  const url = `https://api.vercel.com/v10/projects/${VERCEL_PROJECT_ID}/domains/${domain}${VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(VERCEL_TEAM_ID)}` : ''}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${VERCEL_TOKEN}`,
      'Content-Type': 'application/json',
    },
  body: undefined,
  });
  return await res.json();
}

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
      await removeFromVercel(domain);
      await deleteDoc(mappingRef);
    }
    await removeDomain(user.uid, site.id, domain);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
