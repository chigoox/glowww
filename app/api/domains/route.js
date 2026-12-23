// POST: add domain, GET: list domains for a site
import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { cleanDomain } from '@/lib/customDomains';
import { addDomain, getDomain, getDomainsForSite } from '@/lib/domains';
import { adminDb } from '@/lib/firebaseAdmin';
import { readJson, refuse, requireSiteOwner } from '@/lib/routeGuard';
import { planOf } from '@/lib/subscriptions';

export const runtime = 'nodejs';

export async function POST(req) {
  try {
    const body = await readJson(req);
    const { user, site, response } = await requireSiteOwner(req, body.siteId, body.userId);
    if (response) return response;
    const domain = cleanDomain(body.domain);
    if (!domain) return refuse('BAD_REQUEST', 'Enter a domain like mysite.com');

    const existing = await getDomain(user.uid, site.id, domain);
    if (!existing) {
      const account = (await adminDb.collection('users').doc(user.uid).get()).data() || {};
      if (!planOf(account).features.customDomains) return refuse('PLAN_NEEDED', 'Your own domain comes with the Pro and Business plans.');
    }
    const result = existing || await addDomain(user.uid, site.id, domain, `glow-${randomBytes(12).toString('hex')}`);
    return NextResponse.json({
      ok: true, domain, verificationToken: result.verificationToken, status: result.status
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const { user, site, response } = await requireSiteOwner(req, searchParams.get('siteId'), searchParams.get('userId'));
    if (response) return response;
    const domains = await getDomainsForSite(user.uid, site.id);
    return NextResponse.json({ ok: true, domains });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
