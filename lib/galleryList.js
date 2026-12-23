// What the template gallery lists, and where "Use template" leads. Kept apart from its screens.
import { count } from '@/lib/format';
import { showing } from '@/lib/platformAdmin';
import { withQuery } from '@/lib/returnPath';

const NAMES = {
  landing: 'Landing page', business: 'Business', portfolio: 'Portfolio', ecommerce: 'Online shop',
  blog: 'Blog', events: 'Events', personal: 'Personal', other: 'Other'
};
export const categoryName = (category) => NAMES[category] || category;
export const CATEGORIES = Object.entries(NAMES).map(([value, label]) => ({ value, label }));

export const SORTS = [
  { value: 'suggested', label: 'Suggested' },
  { value: 'newest', label: 'Newest' },
  { value: 'used', label: 'Most used' },
  { value: 'rated', label: 'Top rated' }
];
const ORDER = {
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  used: (a, b) => b.uses - a.uses,
  rated: (a, b) => b.rating - a.rating
};

// The list arrives best first, so "Suggested" leaves it alone.
export function inGallery(list, { words = '', category = '', only = '', sort = 'suggested' } = {}) {
  const found = showing(list, { words, fields: ['name', 'description', 'maker', 'tags'], only: { category } })
    .filter((template) => only !== 'mine' || template.mine);
  return ORDER[sort] ? [...found].sort(ORDER[sort]) : found;
}

export const categoriesIn = (list) =>
  [...new Set(list.map(({ category }) => category))].map((value) => ({ value, label: categoryName(value) }));

// Reasons are typed by hand, and other words follow them.
export const sentence = (words) => words.trim().replace(/([^.!?])$/, '$1.');

export const usedText = (uses) => (uses === 0 ? 'Not yet' : uses === 1 ? 'Once' : `${count(uses)} times`);

export function startAt(templateId, signedIn) {
  const naming = withQuery('/dashboard', { tab: 'templates', use: templateId });
  return signedIn ? naming : withQuery('/Login', { redirect: naming });
}
