import { headers } from 'next/headers';
import { fetchSiteByHost, isIndexable, isOurHost } from '../lib/seo';

// The screens behind our home page. Customers' sites under /u/ stay open.
const PRIVATE = ['/dashboard', '/admin', '/Editor', '/Preview', '/api/'];

// A failed lookup must stay an error: "go away" would be believed for a day.
export default async function robots() {
  const host = (await headers()).get('host');
  const ours = isOurHost(host);
  if (!ours && !isIndexable(await fetchSiteByHost(host))) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return {
    rules: [{ userAgent: '*', allow: '/', ...(ours && { disallow: PRIVATE }) }],
    sitemap: `https://${host.toLowerCase()}/sitemap.xml`
  };
}
