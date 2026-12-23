// A published site is a copy of its pages, kept beside them. Visitors only ever get the copy,
// so an owner can change things in their own time and publish when they're done.
const millis = (when) => when?.toMillis?.() ?? (when ? new Date(when).getTime() : 0);

// Which set of pages visitors get. Sites published before copies were kept have none yet.
export const pagesShown = (site) => (site.isPublished && site.liveAt ? 'live' : 'pages');

// Whether the owner has changed any page since visitors were last given a copy.
export const hasChanges = (site, pages) => Boolean(site.isPublished) && (
  pages.length !== site.livePages || pages.some((page) => millis(page.updatedAt) > millis(site.liveAt))
);
