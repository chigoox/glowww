// POST: verify domain ownership and attach to Vercel
import { NextResponse } from 'next/server';
import { cleanDomain } from '@/lib/customDomains';
import { getDomain, updateDomainStatus } from '@/lib/domains';
import { readJson, refuse, requireSiteOwner } from '@/lib/routeGuard';
import { updateSite } from '@/lib/sites';
import { db, doc, getDoc, setDoc } from '@/lib/serverFirestore';

export const runtime = 'nodejs';

const VERCEL_PROJECT_ID = process.env.VERCEL_PROJECT_ID;
const VERCEL_TOKEN = process.env.VERCEL_TOKEN;
const VERCEL_TEAM_ID = process.env.VERCEL_TEAM_ID;

async function checkTxtRecord(domain, expectedValue) {
  const host = `_glow-verify.${domain}`;
  const resolvers = [
    { name: 'google', url: `https://dns.google/resolve?name=${host}&type=TXT`, type: 'google' },
    { name: 'cloudflare', url: `https://cloudflare-dns.com/dns-query?name=${host}&type=TXT`, type: 'cloudflare', headers: { Accept: 'application/dns-json' } },
  ];
  let found = false;
  const details = [];
  for (const r of resolvers) {
    try {
      const res = await fetch(r.url, { headers: r.headers });
      const data = await res.json();
      const answers = (data?.Answer || []).map(a => (a.data || '').replace(/"/g, '').trim());
      const match = answers.includes(expectedValue);
      if (match) found = true;
      details.push({ resolver: r.name, answers, match });
      if (found) break; // stop early if any resolver matches
    } catch (e) {
      details.push({ resolver: r.name, error: e.message });
    }
  }
  return { found, details };
}

async function attachToVercel(domain) {
  const url = `https://api.vercel.com/v10/projects/${VERCEL_PROJECT_ID}/domains${VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(VERCEL_TEAM_ID)}` : ''}`;
  const body = { name: domain };
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${VERCEL_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  return await res.json();
}

export async function POST(req) {
  try {
    const body = await readJson(req);
    const { user, site, response } = await requireSiteOwner(req, body.siteId, body.userId);
    if (response) return response;
    const domain = cleanDomain(body.domain);
    if (!domain) return refuse('BAD_REQUEST', 'Enter a domain like mysite.com');
    const userId = user.uid;
    const siteId = site.id;

    const domainDoc = await getDomain(userId, siteId, domain);
    if (!domainDoc) return refuse('NOT_FOUND', 'Domain not found');
    const { found, details } = await checkTxtRecord(domain, domainDoc.verificationToken);
    if (!found) {
      const msg = 'TXT record not found yet. DNS may still be propagating.';
      await updateDomainStatus(userId, siteId, domain, 'pending', msg);
      return NextResponse.json({ ok: false, error: msg, resolvers: details });
    }
    if (domainDoc.status !== 'active') {
      await updateDomainStatus(userId, siteId, domain, 'verified');
    }

    // Attach to Vercel (if env configured)
    let attached = false;
    let vercelWarning = null;
    if (!VERCEL_PROJECT_ID || !VERCEL_TOKEN) {
      vercelWarning = 'VERCEL_PROJECT_ID / VERCEL_TOKEN missing; add them then re-verify to attach.';
    } else {
      const vercelRes = await attachToVercel(domain);
      if (vercelRes?.error) {
        const code = vercelRes.error.code || vercelRes.error.message || '';
        if (/already/i.test(code)) {
          attached = true; // already attached to this / another project but accessible
        } else {
          await updateDomainStatus(userId, siteId, domain, 'error', vercelRes.error.message || 'Vercel error');
          return NextResponse.json({ ok: false, error: vercelRes.error.message || 'Vercel error', resolvers: details, stage: 'attach' });
        }
      } else {
        attached = true;
      }
    }

    if (attached) {
      await updateDomainStatus(userId, siteId, domain, 'active');
    }

    // The middleware reads this record to find the site for a web address.
    const profile = (await getDoc(doc(db, 'users', userId))).data() || {};
    await setDoc(doc(db, 'domains', domain), {
      domain,
      userId,
      siteId,
      username: profile.username || profile.displayName || '',
      site: String(site.subdomain || site.name || ''),
      status: 'active',
      updatedAt: Date.now(),
    });
    await updateSite(userId, siteId, { customDomain: domain });

  return NextResponse.json({ ok: true, domain, status: attached ? 'active' : 'verified', attached, warning: vercelWarning, resolvers: details });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
