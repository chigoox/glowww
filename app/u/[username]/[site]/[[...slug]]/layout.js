import { findPageByPath } from '../../../../../lib/pagePaths';
import { fetchSiteAndPages, buildPageMetadata } from '../../../../../lib/seo';

export const revalidate = 300; // 5 minutes

async function resolveSiteAndPage({ username, site: siteParam, slug = [] }) {
  const { site, pages } = await fetchSiteAndPages(username, siteParam);
  const slugPath = [].concat(slug).join('/');
  return { site, page: findPageByPath(pages, slugPath), slugPath };
}

export async function generateMetadata({ params }) {
  // `params` may be a proxy that must be awaited in Next.js internals.
  const awaitedParams = (await params) || {};
  const { site, page, slugPath } = await resolveSiteAndPage(awaitedParams);
  return buildPageMetadata(site, page, slugPath);
}

export default function PageLayout({ children }) {
  return <>{children}</>;
}
