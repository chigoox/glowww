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

// Where to go after signing in: the page that asked for it, or the dashboard.
export const afterSignIn = ({ search, origin }) => localPath(new URLSearchParams(search).get('redirect'), origin);

export function withQuery(path, params) {
  const [pathname, search] = path.split('?');
  const query = new URLSearchParams(search);
  for (const [name, value] of Object.entries(params)) query.set(name, value);
  return `${pathname}?${query}`;
}

// Signing up instead of in, or the other way round, still ends up where they were going.
export function keepReturn(path, search) {
  const redirect = new URLSearchParams(search).get('redirect');
  return redirect ? withQuery(path, { redirect }) : path;
}

// Where to send somebody signed out so that they come back to this page.
export const signInPath = ({ pathname, search }) => withQuery('/Login', { redirect: pathname + search });
