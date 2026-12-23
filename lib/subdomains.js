// Names that can sit in front of our own domain. The sign-up of a site, the
// availability check and the settings screen all ask here, so they agree.
const RESERVED = new Set(['www', 'api', 'admin', 'app', 'mail', 'ftp', 'localhost', 'test', 'staging', 'dev']);

// "Tony's Café" is tonys-cafe.
export const toSubdomain = (name) => (typeof name === 'string' ? name : '')
  .normalize('NFD').replace(/[\u0300-\u036f'’]/g, '')
  .trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 63).replace(/-+$/, '');

// What stops this name being used ('reserved' or 'invalid'), or null.
export function subdomainProblem(name) {
  if (RESERVED.has(name)) return 'reserved';
  return typeof name === 'string' && /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(name) ? null : 'invalid';
}
