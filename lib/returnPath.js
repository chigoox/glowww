const HOME = '/dashboard';

// Only ever send people back to a page on this site.
export function localPath(returnUrl, origin) {
  if (typeof returnUrl !== 'string' || !/^(\/|https?:)/i.test(returnUrl)) return HOME;
  try {
    const url = new URL(returnUrl, origin);
    return url.origin === origin ? `${url.pathname}${url.search}` : HOME;
  } catch {
    return HOME;
  }
}

export function withQuery(path, params) {
  const [pathname, search] = path.split('?');
  const query = new URLSearchParams(search);
  for (const [name, value] of Object.entries(params)) query.set(name, value);
  return `${pathname}?${query}`;
}
