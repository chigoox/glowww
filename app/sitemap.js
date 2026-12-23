import { headers } from 'next/headers';
import { fetchSiteByHost, filterIndexablePages, isIndexable, isOurHost } from '../lib/seo';
import { pathIn } from '../lib/pagePaths';
import { pagesOf } from '../lib/publicSites';

const dateOf = (one) => one.updatedAt?.toDate?.() || one.createdAt?.toDate?.();

export default async function sitemap() {
  const host = (await headers()).get('host');
  if (isOurHost(host)) return ['/', '/templates'].map((path) => ({ url: `https://${host}${path}` }));

  const site = await fetchSiteByHost(host);
  if (!isIndexable(site)) return [];
  const pages = await pagesOf(site);
  const pathOf = pathIn(pages);
  return [{ url: `https://${host}/`, lastModified: dateOf(site) }, ...filterIndexablePages(pages).map((page) => ({
    url: `https://${host}/${pathOf(page).split('/').map(encodeURIComponent).join('/')}`,
    lastModified: dateOf(page)
  }))];
}
