import { toSubdomain } from '@/lib/subdomains';

// Where a published site opens on our own domain.
export const sitePath = (username, site, page) => `/u/${[username, site.subdomain || site.name, page].filter(Boolean).map(encodeURIComponent).join('/')}`;

// The address to show as a site's name changes: the name's own, until someone picks another.
export const followName = (address, oldName, newName) => (!address || address === toSubdomain(oldName) ? toSubdomain(newName) : address);
