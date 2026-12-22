// Asking the server for other people's templates. The browser cannot read them from
// the database, because private ones and makers' details are filtered out on the way.
import { askServer } from '@/lib/authFetch';

const ask = (path, options) => askServer('GET', `${path}?${new URLSearchParams(options)}`);

export const suggestedTemplates = async (limit) => (await ask('/api/recommendations', { limit })).recommendations;

export const templatesByIds = async (ids) => (ids.length ? (await ask('/api/templates', { action: 'by-ids', ids: ids.join(',') })).templates : []);

const SORTS = { newest: 'newest', rating: 'rating', downloads: 'usage' };

export const searchTemplates = async (searchQuery, { category, sortBy }, limit) => (await ask('/api/templates', {
  action: 'list',
  searchQuery,
  limit,
  ...(category ? { category } : {}),
  ...(SORTS[sortBy] ? { sortBy: SORTS[sortBy] } : {})
})).templates;

// A look at, or a click on, a gallery.
export const countGalleryVisit = (collectionId, type) => askServer('POST', '/api/analytics/track', { type, collectionId }).catch(() => {});
