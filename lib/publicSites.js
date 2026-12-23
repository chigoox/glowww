// What the public may see of a site. Server only: visitors have no access to the
// database, so everything they are shown is picked out here.
import { cache } from 'react';
import { adminDb } from '@/lib/firebaseAdmin';
import { withIcons } from './buttonIcons';
import { forVisitors } from '@/lib/forVisitors';
import { findPageByPath } from '@/lib/pagePaths';
import { no } from '@/lib/routeGuard';
import { pagesShown } from '@/lib/publishing';
import { menuPages } from '@/lib/siteMenu';
import { readPageContent } from '@/lib/sites';

const decoded = (text) => {
  try { return decodeURIComponent(text); } catch { return text; }
};

// The site at /u/{username}/{site}, drafts included: callers decide who may see
// one. Goes by address first, as names can repeat. Asked for several times while one page
// is being drawn, and looked up once.
export const findSite = cache(async (username, siteParam) => {
  if (!username || !siteParam) return null;
  const owner = (await adminDb.collection('users').where('username', '==', String(username).toLowerCase()).limit(1).get()).docs[0];
  if (!owner) return null;

  for (const name of new Set([siteParam, decoded(siteParam)])) {
    for (const field of ['subdomain', 'name']) {
      const { docs } = await owner.ref.collection('sites').where(field, '==', name).get();
      const found = docs.find((site) => site.data().isPublished) || docs[0];
      if (found) return { ...found.data(), id: found.id, userId: owner.id };
    }
  }
  return null;
});

const readPages = async (site, which) => {
  const { docs } = await adminDb.collection('users').doc(site.userId)
    .collection('sites').doc(site.id)
    .collection(which).orderBy('createdAt', 'asc').get();
  return docs.map((page) => ({ ...page.data(), id: page.id }));
};

// The pages as visitors get them
export const pagesOf = cache((site) => readPages(site, pagesShown(site)));

// All that the browser is told about a site
export const publicPart = (site, isDraft = false) => ({ id: site.id, userId: site.userId, name: site.name, subdomain: site.subdomain || null, isPublished: !!site.isPublished, isDraft });

// A site as visitors get it. Its draft, asked for or all there is, is for whoever `maySeeDraft(site)`.
export async function openSite({ username, site: siteParam, page: path, draft }, maySeeDraft = () => false) {
  const site = await findSite(username, siteParam);
  const isDraft = Boolean(draft) || !site?.isPublished;
  if (!site || (isDraft && !(await maySeeDraft(site)))) throw no('NOT_FOUND', 'Site not found or not published');
  const pages = await (isDraft ? readPages(site, 'pages') : pagesOf(site));
  const page = findPageByPath(pages, path);
  if (!page) throw no('NOT_FOUND', 'Page not found');
  return {
    site: publicPart(site, isDraft),
    page: {
      id: page.id, name: page.name, title: page.title || page.name || '', slug: page.slug || null, isHome: !!page.isHome,
      content: await withIcons(forVisitors(readPageContent(page)))
    },
    pages: menuPages(pages)
  };
}

// Which site answers at {subdomain}.our-domain, for the address routing.
export async function siteAtSubdomain(subdomain) {
  const { docs } = await adminDb.collectionGroup('sites').where('subdomain', '==', subdomain).limit(1).get();
  if (!docs[0]) return null;
  const owner = docs[0].ref.parent.parent;
  return { username: (await owner.get()).data()?.username || '', site: subdomain, siteId: docs[0].id, userId: owner.id };
}
