// A site's own menu: which pages it lists, and where links on the site lead.
// A site opens at /u/{username}/{site}, or at the root of its own domain, so every
// link to one of its pages has to go through `siteLink`.
import { findPageByPath } from './pagePaths';

const idsOf = (page) => [page.key, page.slug, page.id].filter(Boolean);
const keyOf = (page) => (page.isHome ? 'home' : idsOf(page)[0]);

// Everything a menu needs to know about the pages, and safe for anyone to see.
export function menuPages(pages) {
  return pages.map((page) => {
    const key = keyOf(page);
    const parent = !page.isHome && pages.find((other) => other !== page && !other.isHome && idsOf(other).includes(page.parentKey));
    const name = String(page.name || page.title || key);
    return {
      key,
      name: name === 'home' ? 'Home' : name,
      path: page.isHome ? '/' : (page.path && page.path !== '/' ? page.path : `/${key}`),
      parentKey: parent ? keyOf(parent) : null,
      isHome: !!page.isHome
    };
  });
}

// `pages` as `menuPages` gives them. Pages under another come as its `children`, each
// with how much further down it is.
export function menuItems(pages, { navMode = 'top-level', showHomePage = true, customSelectedPages, maxMenuDepth = 2 } = {}) {
  const item = ({ key, name, path }) => ({ id: key, name, path, children: [] });
  const known = new Set(pages.map((page) => page.key));
  const home = pages.filter((page) => page.isHome && showHomePage).map(item);

  if (navMode === 'custom') {
    const picked = (customSelectedPages || []).map((key) => pages.find((page) => page.key === key && !page.isHome));
    return [...home, ...picked.filter(Boolean).map(item)];
  }

  const listed = new Set();
  const under = (key, depth) => (depth + 2 > maxMenuDepth ? [] : pages.filter((page) => page.parentKey === key && !listed.has(page.key)).flatMap((page) => {
    listed.add(page.key);
    return [{ ...item(page), depth }, ...under(page.key, depth + 1)];
  }));
  const withPagesUnder = (page) => {
    listed.add(page.key);
    return { ...item(page), children: navMode === 'top-level' ? [] : under(page.key, 0) };
  };
  const others = pages.filter((page) => !page.isHome);
  const top = others.filter((page) => !known.has(page.parentKey)).map(withPagesUnder);
  // Pages that are only under each other have no top one to hang from.
  const reachable = (page, seen = new Set()) => !page || !page.parentKey || (!seen.has(page.key) && reachable(pages.find((one) => one.key === page.parentKey), seen.add(page.key)));
  const adrift = others.filter((page) => !reachable(page)).flatMap((page) => (listed.has(page.key) ? [] : [withPagesUnder(page)]));
  return [...home, ...top, ...adrift];
}

// What comes before a page's address, from the address someone is at.
export const siteBase = (pathname) => (/^\/(?:(?:u|draft)\/[^/]+\/[^/]+|Preview)(?=\/|$)/.exec(pathname || '') || [''])[0];

// The full address for whatever an owner typed or picked, or '' if it goes nowhere.
export function siteLink(to, { base = '', pages = [] } = {}) {
  const link = typeof to === 'string' ? to.trim() : '';
  if (!link || /[\u0000-\u001f]/.test(link) || /^\/\\/.test(link)) return '';
  if (/^(#|(mailto|tel|sms):)/i.test(link)) return link;
  if (/^(https?:)?\/\//i.test(link)) return /^(https?:)?\/\/[^/\\\s]/i.test(link) ? link.replace(/^\/\//, 'https://') : '';
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(link)) return '';

  if (!link.startsWith('/')) {
    const page = pages.find((one) => one.key === link);
    if (page) return siteLink(page.path, { base });
    if (/^\+?[\d\s().-]{7,}$/.test(link)) return `tel:${link.replace(/[^\d+]/g, '')}`;
    if (/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(link)) return `mailto:${link}`;
    if (/^[\w-]+(\.[\w-]+)+([:/?#]|$)/.test(link)) return `https://${link}`;
    return `${base}/${link}`;
  }
  if (base && (link === base || link.startsWith(`${base}/`))) return link;
  return link === '/' ? base || '/' : `${base}${link}`;
}

// What to tell an owner about a link while they type it: where it `goes`, or the `problem` with it.
export function whereItGoes(to, pages) {
  if (!to?.trim()) return {};
  const link = siteLink(to, { pages });
  if (!link) return { problem: 'Pick a page, or type a web address such as example.com' };
  if (link.startsWith('/')) {
    const page = findPageByPath(pages, link.split(/[?#]/)[0]);
    return page ? { goes: `Opens your page ${page.name}` } : { problem: `Your site has no page at ${link}` };
  }
  if (link.startsWith('#')) return { goes: `Moves to “${link.slice(1)}” on the same page` };
  const [, kind, who] = /^(mailto|tel|sms):(.*)$/i.exec(link) || [];
  const does = { mailto: 'Starts an email to', tel: 'Calls', sms: 'Starts a text message to' }[kind?.toLowerCase()];
  return { goes: does ? `${does} ${who}` : `Opens ${link}` };
}

// The page being read, for marking it in the menu.
export const pageKeyAt = (pages, pathname) => findPageByPath(pages, (pathname || '').slice(siteBase(pathname).length))?.key || null;
