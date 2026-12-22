// A customer's own web address, as typed by them. Null when it can't be one.
export function cleanDomain(value) {
  const domain = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (domain.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(domain)) return null;
  const ours = (process.env.PLATFORM_DOMAIN || '').replace(/^https?:\/\//, '').split(':')[0].toLowerCase();
  if (ours && (domain === ours || domain.endsWith(`.${ours}`))) return null;
  return domain;
}
