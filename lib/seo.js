
// Shared SEO utilities for multi-tenant site + page metadata, sitemap, robots
// Centralizes canonical URL construction, indexability logic, fallback images,
// and Firestore fetch helpers. Keep lightweight to avoid adding client bundle weight.

import { adminDb } from './firebaseAdmin';
import { findSite, pagesOf, siteAtSubdomain } from './publicSites';

/** The published site at /u/{username}/{site}. Drafts stay unknown to search engines. */
export async function fetchSiteByUsernameAndParam(username, siteParam) {
  const site = adminDb && await findSite(username, siteParam);
  return site?.isPublished ? site : null;
}

/** That site with all its pages */
export async function fetchSiteAndPages(username, siteParam) {
  const site = await fetchSiteByUsernameAndParam(username, siteParam);
  return { site, pages: site ? await pagesOf(site) : [] };
}

/** JSON an owner typed, safe to put inside a <script> tag */
export const jsonForScript = (json) => json.replaceAll('<', '\\u003c');

/** Build primary host (customDomain preferred, else subdomain + platform) */
export function buildPrimaryHost(site) {
  if (!site) return null;
  if (site.customDomain) return site.customDomain;
  if (site.subdomain && process.env.PLATFORM_DOMAIN) {
    return `${site.subdomain}.${process.env.PLATFORM_DOMAIN}`;
  }
  return null;
}

/** Build canonical URL given site + optional path (no leading slash required) */
export function buildCanonical(site, path = '') {
  const host = buildPrimaryHost(site);
  if (!host) return null;
  const clean = path ? `/${String(path).replace(/^\//, '')}` : '/';
  return `https://${host}${clean}`;
}

/** Determine if site/page should be indexable */
export function isIndexable(site, page) {
  if (!site) return false;
  if (!site.isPublished) return false;
  if (site.seoIndex === false) return false;
  if (page && page.seoIndex === false) return false;
  return true;
}

/** Sanitize additional meta array: expect [{name,value}] safe tokens only */
export function sanitizeAdditionalMeta(arr) {
  if (!Array.isArray(arr)) return {};
  const meta = {};
  for (const m of arr) {
    if (!m || typeof m !== 'object') continue;
    const name = String(m.name || '').trim();
    const value = String(m.value || '').trim();
    if (!name || !value) continue;
    // Basic guard: no angle brackets to reduce risk of injection
    if (/[<>]/.test(name) || /[<>]/.test(value)) continue;
    if (name.length > 60 || value.length > 500) continue;
    meta[name] = value;
  }
  return meta;
}

/** The picture shown beside a link to the page */
export function resolveOgImages(siteImage, pageImage) {
  const chosen = pageImage || siteImage || process.env.PLATFORM_DEFAULT_OG;
  if (!chosen) return undefined;
  return [{ url: chosen }];
}

/**
 * Build site-level metadata object (without page overrides)
 */
export function buildSiteMetadata(site) {
  if (!site) {
    return {
      title: 'Site not found',
      description: 'The requested site could not be located.',
      robots: { index: false, follow: false }
    };
  }
  const title = site.seoTitle || site.name || 'Untitled Site';
  const description = site.seoDescription || site.description || undefined;
  const canonical = buildCanonical(site, '');
  const ogImages = resolveOgImages(site.seoImage);
  const indexable = isIndexable(site);
  const meta = {
    title,
    description,
    keywords: Array.isArray(site.seoKeywords) ? site.seoKeywords : undefined,
    alternates: canonical ? { canonical } : undefined,
    robots: { index: indexable, follow: indexable },
    openGraph: {
      type: 'website',
      title: site.seoSocialTitle || title,
      description: site.seoSocialDescription || description,
      url: canonical || undefined,
      siteName: site.name || title,
      images: ogImages
    },
    twitter: {
      card: site.seoTwitterCard || 'summary_large_image',
      title: site.seoSocialTitle || title,
      description: site.seoSocialDescription || description,
      images: ogImages ? ogImages.map(i => i.url) : undefined,
      site: site.seoTwitterHandle || undefined
    },
    verification: site.seoGoogleVerification ? { google: site.seoGoogleVerification } : undefined,
    other: sanitizeAdditionalMeta(site.seoAdditionalMeta)
  };
  return meta;
}

/**
 * Build page-level metadata merging site + page overrides. `own` is what `aboutPage` found on it.
 */
export function buildPageMetadata(site, page, slugPath, own = {}) {
  if (!site) return { title: 'Not found', robots: { index: false, follow: false } };
  const siteMeta = buildSiteMetadata(site); // includes site-level fallbacks
  const called = !page?.isHome && (page?.title || page?.name);
  // New pages used to be saved with their name as the title, which says nothing about whose it is.
  const chosen = page?.seoTitle && page.seoTitle !== page.name ? page.seoTitle : null;
  const title = chosen || (called ? `${called} | ${site.name || siteMeta.title}` : siteMeta.title);
  const description = page?.seoDescription || siteMeta.description || own.words;
  const canonical = buildCanonical(site, slugPath || '');
  const ogImages = resolveOgImages(site.seoImage || own.photo, page?.seoImage);
  const indexable = isIndexable(site, page);
  return {
    ...siteMeta,
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
    robots: { index: indexable, follow: indexable },
    openGraph: {
      ...(siteMeta.openGraph || {}),
      title,
      description,
      url: canonical || undefined,
      images: ogImages
    },
    twitter: {
      ...(siteMeta.twitter || {}),
      title,
      description,
      images: ogImages ? ogImages.map(i => i.url) : undefined
    }
  };
}

/** What a page says and shows, for when its owner hasn't written anything for search engines */
export function aboutPage(nodes) {
  const blocks = [];
  const read = (id) => {
    const { type, props, hidden, nodes: inside = [], linkedNodes = {} } = nodes?.[id] || {};
    if (!type || hidden) return;
    blocks.push([type.resolvedName, props]);
    [...inside, ...Object.values(linkedNodes)].forEach(read);
  };
  read('ROOT');
  const words = blocks.filter(([name, { text }]) => name === 'Text' && typeof text === 'string').map(([, { text }]) => text.replace(/\s+/g, ' ').trim());
  const sentence = words.find((text) => text.length >= 40);
  return {
    words: sentence && (sentence.length > 160 ? `${sentence.slice(0, 160).replace(/\s+\S*$/, '')}…` : sentence),
    photo: blocks.find(([name, { src }]) => name === 'Image' && /^https:\/\//.test(src || ''))?.[1].src
  };
}

/** Filter pages collection for indexable (used in sitemap) */
export function filterIndexablePages(pages) {
  return (pages || []).filter(p => !p.isHome && !p.isDraft && !p.isDeleted && p.seoIndex !== false);
}

const bare = (host) => String(host || '').toLowerCase().split(':')[0];

/** Our own address, where the home page and the dashboard live */
export function isOurHost(host) {
  const ours = bare(process.env.PLATFORM_DOMAIN);
  return Boolean(ours) && [ours, `www.${ours}`].includes(bare(host));
}

/** The site that answers at a customer's address: {name}.our-domain, or a domain of their own */
export async function fetchSiteByHost(host) {
  const asked = bare(host);
  if (!adminDb || !asked) return null;
  const under = `.${bare(process.env.PLATFORM_DOMAIN)}`;
  const found = under.length > 1 && asked.endsWith(under)
    ? await siteAtSubdomain(asked.slice(0, -under.length))
    : (await adminDb.collection('domains').doc(asked).get()).data();
  if (!found) return null;
  const site = await adminDb.collection('users').doc(found.userId).collection('sites').doc(found.siteId).get();
  return site.exists ? { ...site.data(), id: site.id, userId: found.userId } : null;
}
