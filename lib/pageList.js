// The pages of a site, as the editor lists them and adds to them. A page is under
// another when its `parentKey` names it: 'home' for home, else the other page's address.
import { toSubdomain } from './subdomains';

const isHome = (page) => Boolean(page.isHome) || page.slug === 'home';
export const pageKey = (page) => (isHome(page) ? 'home' : page.slug || page.id);

// Home first, then every page by name, each followed by the ones under it.
export function pagesInOrder(all) {
  const pages = [...all].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const known = new Set(pages.map(pageKey));
  const under = (key) => pages.filter((page) => !isHome(page) && page.parentKey === key);
  const isTop = (page) => !page.parentKey || page.parentKey === 'home' || !known.has(page.parentKey);
  const listed = [];
  const seen = new Set();
  const list = (page, depth) => {
    if (seen.has(page)) return;
    seen.add(page);
    listed.push({ page, depth });
    if (!isHome(page)) under(pageKey(page)).forEach((child) => list(child, depth + 1));
  };
  pages.filter(isHome).forEach((page) => list(page, 0));
  pages.filter((page) => !isHome(page) && isTop(page)).forEach((page) => list(page, 0));
  pages.forEach((page) => list(page, 0));
  return listed;
}

const pathOf = (page) => page.path || `/${pageKey(page)}`;

// What to store for a new page, or an error saying what to change.
export function pageToAdd({ name, address, under = 'home' }, pages) {
  const called = String(name || '').trim();
  if (!called) throw new Error('Give the page a name.');
  const slug = toSubdomain(address || called);
  if (!slug) throw new Error('Choose an address for this page, using letters or numbers.');
  if (pages.some((page) => pageKey(page) === slug)) throw new Error(`Another page already uses /${slug}. Choose a different address.`);
  const parent = under === 'home' ? null : pages.find((page) => pageKey(page) === under);
  if (!parent && slug === 'shop') throw new Error('/shop is where your shop opens. Choose a different address.');
  return { name: called, slug, isHome: false, parentKey: parent ? under : 'home', path: `${parent ? pathOf(parent) : ''}/${slug}` };
}
