import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import SitePage from '@/app/Components/live/SitePage';
import Visit from '@/app/Components/live/Visit';
import { withIcons } from '@/lib/buttonIcons';
import { forVisitors } from '@/lib/forVisitors';
import { OWN_ADDRESS } from '@/lib/ownAddress';
import { findPageByPath } from '@/lib/pagePaths';
import { publicPart } from '@/lib/publicSites';
import { aboutPage, buildPageMetadata, fetchSiteAndPages } from '@/lib/seo';
import { menuPages } from '@/lib/siteMenu';
import { readPageContent } from '@/lib/sites';

// Once for the page and its details in search results together
const open = cache(async (username, siteParam, path) => {
  const { site, pages } = await fetchSiteAndPages(username, siteParam);
  const page = findPageByPath(pages, path);
  if (!page) return { site, pages };
  const ownAddress = (await headers()).has(OWN_ADDRESS);
  return { site, pages, page, ownAddress, nodes: await withIcons(forVisitors(readPageContent(page), { ownAddress })) };
});

const asked = async (params) => {
  const { username, site, slug = [] } = await params;
  const path = slug.join('/');
  return { username, siteParam: site, path, ...(await open(username, site, path)) };
};

export async function generateMetadata({ params }) {
  const { site, page, path, nodes } = await asked(params);
  if (!page) return { title: 'Page not found', robots: { index: false, follow: false } };
  return buildPageMetadata(site, page, path, aboutPage(nodes));
}

// A page of a published site, drawn on the server so it can be read as soon as it arrives.
export default async function PublishedPage({ params }) {
  const { username, siteParam, path, site, pages, page, nodes, ownAddress } = await asked(params);
  if (!page) notFound();

  const base = ownAddress ? '' : `/u/${username}/${siteParam}`;
  const shown = publicPart(site);
  return (
    <>
      <SitePage nodes={nodes} site={shown} pages={menuPages(pages)} pageId={page.id} base={base} at={`${base}/${path}`.replace(/(.)\/$/, '$1')} />
      <Visit site={shown} username={username} title={page.title || page.name || ''} />
    </>
  );
}
