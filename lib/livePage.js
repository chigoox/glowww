// Which live page a form is on, or null on a draft, where there is nobody to send a message to yet.
export const livePageOf = (site, pageId) => (site?.isPublished && pageId ? { ownerId: site.userId, siteId: site.id, pageId } : null);
