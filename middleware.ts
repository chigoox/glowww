import { NextRequest, NextResponse } from 'next/server';
import { OWN_ADDRESS } from './lib/ownAddress';

// Our own address, like "studio.example.com" or "localhost:3000".
const PLATFORM_DOMAIN = process.env.PLATFORM_DOMAIN || '';
const PLATFORM_HOST = (PLATFORM_DOMAIN || 'localhost').split(':')[0];
const RESERVED = new Set(['www', 'api', 'admin', 'mail', 'ftp', 'dev']);

// Where to ask whose site an address is: our own address once it's set up. Until then,
// this build's address on Vercel, and whatever comes after the first dot.
function placesToAsk(host: string) {
  if (process.env.PLATFORM_ORIGIN) return [process.env.PLATFORM_ORIGIN];
  if (PLATFORM_DOMAIN) return [`${/^(localhost|127\.0\.0\.1|.+\.localhost)$/.test(PLATFORM_HOST) ? 'http' : 'https'}://${PLATFORM_DOMAIN}`];
  const build = process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : [];
  return [...build, `https://${host.split('.').slice(-2).join('.')}`];
}

// What to ask. An address under ours is a name in front of it; any other is a domain of the
// customer's own. Before ours is set up there's no telling, so it's one, then the other.
function questionsAbout(host: string) {
  const [name, ...rest] = host.split('.');
  const domain = [`/api/domain-lookup?domain=${encodeURIComponent(host)}`];
  const subdomain = RESERVED.has(name) ? [] : [`/api/subdomain-lookup?subdomain=${encodeURIComponent(name)}`];
  if (PLATFORM_DOMAIN) return host.endsWith(`.${PLATFORM_HOST}`) ? subdomain : domain;
  return rest.length >= 2 ? [...domain, ...subdomain] : domain;
}

// Shows a site at its own address, and lets the page know that it is on one.
function showSite(req: NextRequest, { username, site }) {
  const url = req.nextUrl.clone();
  url.pathname = `/u/${username}/${site}${req.nextUrl.pathname}`;
  const headers = new Headers(req.headers);
  headers.set(OWN_ADDRESS, '1');
  return NextResponse.rewrite(url, { request: { headers } });
}

// Everything else, without anything a browser says about being on a site's own address.
function carryOn(req: NextRequest) {
  if (!req.headers.has(OWN_ADDRESS)) return NextResponse.next();
  const headers = new Headers(req.headers);
  headers.delete(OWN_ADDRESS);
  return NextResponse.next({ request: { headers } });
}

async function siteFrom(url: string) {
  try {
    const answer = await fetch(url, { cache: 'no-store' });
    const { ok, mapping } = answer.ok ? await answer.json() : { ok: false, mapping: null };
    return ok && mapping?.username && mapping?.site ? mapping : null;
  } catch (error) {
    console.warn('[middleware] could not look up an address', url, error?.message);
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const host = req.headers.get('host')?.toLowerCase().split(':')[0];
  if (!host || host === PLATFORM_HOST) return carryOn(req);

  for (const question of questionsAbout(host)) {
    for (const place of placesToAsk(host)) {
      const site = await siteFrom(place + question);
      if (site) return showSite(req, site);
    }
  }
  return carryOn(req);
}

export const config = {
  matcher: ['/((?!_next|api|static|public|favicon.ico|robots.txt|sitemap.xml).*)'],
};
