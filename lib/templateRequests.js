// Asking the server for other people's templates. The browser cannot read them from
// the database, because private ones and makers' details are filtered out on the way.
import { askServer } from '@/lib/authFetch';

const ask = (path, options) => askServer('GET', `${path}?${new URLSearchParams(options)}`);

export const templatesByIds = async (ids) => (ids.length ? (await ask('/api/templates', { action: 'by-ids', ids: ids.join(',') })).templates : []);

// A look at, or a click on, a gallery.
export const countGalleryVisit = (collectionId, type) => askServer('POST', '/api/analytics/track', { type, collectionId }).catch(() => {});
