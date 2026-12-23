import { forOwner } from '@/lib/routeGuard';
import { publishSite, unpublishSite } from '@/lib/siteRecords';

// Put a site in front of visitors as its pages are now, or take it away from them.
export const POST = forOwner(async (uid, body) => ({ site: await publishSite(uid, body.siteId) }));
export const DELETE = forOwner(async (uid, body) => ({ site: await unpublishSite(uid, body.siteId) }));
