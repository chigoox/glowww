import { toSubdomain } from '@/lib/subdomains';

const under = (start) => (username, site, page) => `/${start}/${[username, site.subdomain || site.name, page].filter(Boolean).map(encodeURIComponent).join('/')}`;

// Where a published site opens on our own domain, and where its owner sees changes they haven't published.
export const sitePath = under('u');
export const draftPath = under('draft');

// The address to show as a site's name changes: the name's own, until someone picks another.
export const followName = (address, oldName, newName) => (!address || address === toSubdomain(oldName) ? toSubdomain(newName) : address);
