// What an admin needs to judge a template other people can see.
import { nameOrAnonymous } from '@/lib/publicTemplate';

// Everything the list shows. The page itself is left out because it can be very large.
export const REVIEW_FIELDS = [
  'name', 'description', 'category', 'tags', 'thumbnail', 'creatorDisplayName', 'type', 'price', 'isListed', 'isActive',
  'moderationStatus', 'isFeatured', 'reviewNotes', 'downloadCount', 'usageCount', 'averageRating', 'totalRatings', 'createdAt'
];

export const isDown = (template) => template.moderationStatus === 'rejected' || template.isActive === false;

function stateOf(template) {
  if (isDown(template)) return 'down';
  return template.moderationStatus === 'approved' ? 'approved' : 'waiting';
}

// Null for a template only its maker can see: there is nothing to decide.
export function forReview(id, template) {
  if (!isDown(template) && template.isListed !== true) return null;
  return {
    id,
    name: template.name || 'Untitled',
    description: template.description || '',
    category: template.category || null,
    tags: template.tags || [],
    thumbnail: template.thumbnail || null,
    maker: nameOrAnonymous(template.creatorDisplayName),
    price: template.type && template.type !== 'free' ? template.price || 0 : 0,
    state: stateOf(template),
    featured: template.isFeatured === true,
    reason: template.reviewNotes || null,
    downloads: template.downloadCount || 0,
    uses: template.usageCount || 0,
    rating: template.totalRatings ? template.averageRating : null,
    ratings: template.totalRatings || 0,
    createdAt: template.createdAt?.toDate?.()?.toISOString() || null
  };
}

const WORDS = /text|title|label|content|heading|description|caption|placeholder|^alt$/i;
const ADDRESS = /(?:https?:)?\/\/[^\s"'()<>\\]+|(?:javascript|data:text\/html)[^\s"'<>]*/gi;
const plain = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function* strings(value, key = '') {
  if (typeof value === 'string') yield [key, value];
  else if (value && typeof value === 'object') {
    for (const [name, inner] of Object.entries(value)) yield* strings(inner, Array.isArray(value) ? key : name);
  }
}

// The words on a template and every address it points to, so spam and scripts can
// be spotted without running someone else's page in an admin's browser.
export function insideTemplate(jsonData) {
  let nodes;
  try {
    nodes = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
  } catch { /* not a page we can read */ }
  if (!nodes?.ROOT) return { readable: false, words: [], links: [] };
  const words = new Set();
  const links = new Set();
  for (const node of Object.values(nodes)) {
    for (const [key, value] of strings(node?.props)) {
      for (const address of value.match(ADDRESS) || []) links.add(address);
      if (WORDS.test(key) && plain(value) && !/^(https?:|#|var\()/.test(value)) words.add(plain(value));
    }
  }
  return { readable: true, words: [...words], links: [...links] };
}
