// Finding the page an address points at. Used by the visitor's page, search
// engine details and previews, so they always agree.
const slugify = (text) => String(text).toLowerCase().replace(/[^a-z0-9]/g, '-');
const trimmed = (path) => String(path || '').replace(/^\/+|\/+$/g, '');

const ownNames = (page) => [
  page.path && trimmed(page.path),
  page.key,
  page.slug,
  page.id,
  page.name,
  page.title && slugify(page.title),
  page.name && slugify(page.name)
].filter(Boolean).map(String);

const byKey = (pages) => Object.fromEntries(pages.filter((page) => page.key).map((page) => [page.key, page]));

// "about/team" for a page under another page.
const pathOf = (page, pagesByKey) => {
  const parts = [];
  const seen = new Set();
  for (let at = page; at && !at.isHome && !seen.has(at); at = pagesByKey[at.parentKey]) {
    seen.add(at);
    parts.unshift(at.key || at.slug || slugify(at.title || at.name || at.id));
  }
  return parts.join('/');
};

export function findPageByPath(pages, path) {
  const wanted = trimmed(path);
  if (!wanted) return pages.find((page) => page.isHome) || null;

  const pagesByKey = byKey(pages);
  const last = wanted.split('/').pop();
  const lower = wanted.toLowerCase();
  return pages.find((page) => ownNames(page).includes(wanted))
    || pages.find((page) => !page.isHome && pathOf(page, pagesByKey) === wanted)
    || pages.find((page) => ownNames(page).includes(last))
    || pages.find((page) => ownNames(page).some((name) => name.toLowerCase() === lower))
    || null;
}

export const pathIn = (pages) => {
  const pagesByKey = byKey(pages);
  return (page) => pathOf(page, pagesByKey);
};
