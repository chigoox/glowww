// The browser's side of lib/siteRecords.js: things only the server may do to a site.
import { askServer } from '@/lib/authFetch';

export const createSite = async (site) => (await askServer('POST', '/api/user/sites', site)).site;
export const moveSite = async (siteId, subdomain) => (await askServer('PATCH', '/api/user/sites', { siteId, subdomain })).subdomain;
export const deleteSite = (siteId) => askServer('DELETE', '/api/user/sites', { siteId });
