// The template gallery: which templates someone can use, and what a card says.
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebaseAdmin';
import { makerName, nameOrAnonymous } from '@/lib/publicTemplate';
import { isDocId, no } from '@/lib/routeGuard';
import { recentInteractions, rankTemplates } from '@/lib/templateDiscovery';
import { getTemplates, saveTemplate } from '@/lib/templateMarketplace';
import { pageOf, wordsOn } from '@/lib/templatePage';
import { isDown } from '@/lib/templateReview';

// A template can carry a price, but there is no way to pay for one yet, so priced
// ones stay with their maker.
export const canUse = (template, uid) =>
  (Boolean(uid) && template.createdBy === uid) || (template.isListed === true && !isDown(template) && !(template.price > 0));

function card(template, uid) {
  const mine = Boolean(uid) && template.createdBy === uid;
  return {
    id: template.id,
    name: template.name,
    description: template.description || '',
    category: template.category || 'other',
    tags: template.tags || [],
    picture: template.thumbnail || null,
    ...(template.thumbnail ? {} : { words: wordsOn(pageOf(template.jsonData)).slice(0, 3).map((words) => words.slice(0, 80)) }),
    maker: nameOrAnonymous(template.creatorDisplayName),
    uses: template.usageCount || 0,
    rating: template.averageRating || 0,
    ratings: template.totalRatings || 0,
    createdAt: template.createdAt,
    ...(template.why ? { why: template.why } : {}),
    ...(mine ? { mine, shared: template.isListed === true } : {}),
    ...(mine && isDown(template) ? { takenDown: template.reviewNotes || 'No reason was given.' } : {})
  };
}

// Best first for this person. The newest, the ones we picked however old they are,
// and all of their own.
export async function galleryFor(uid) {
  const lists = await Promise.all([
    getTemplates({ limitCount: 100 }),
    getTemplates({ limitCount: 50, onlyFeatured: true }),
    ...(uid ? [getTemplates({ limitCount: 100, userId: uid })] : [])
  ]);
  const failed = lists.find(({ success }) => !success);
  if (failed) throw new Error(failed.error);
  const found = [...new Map(lists.flatMap(({ templates }) => templates).map((template) => [template.id, template])).values()];
  const usable = found.filter((template) => canUse(template, uid) && pageOf(template.jsonData));
  return rankTemplates(usable, uid ? await recentInteractions(uid) : []).map((template) => card(template, uid));
}

// The page on a template, for someone about to use it. `toCount` is the record to
// count that on, and is empty when it is their own.
export async function takeTemplate(uid, templateId) {
  const ref = isDocId(templateId) && adminDb.collection('pageTemplates').doc(templateId);
  const template = ref && (await ref.get()).data();
  const page = template && canUse(template, uid) && pageOf(template.jsonData);
  if (!page) throw no('NOT_FOUND', "That template can't be used any more. Pick another one.");
  return { page, toCount: template.createdBy === uid ? null : ref };
}

export async function putOnPage(uid, templateId) {
  const { page, toCount } = await takeTemplate(uid, templateId);
  if (toCount) await toCount.update({ usageCount: FieldValue.increment(1) });
  return page;
}

const text = (value, most) => (typeof value === 'string' ? value.trim().slice(0, most) : '');
const isLink = (value) => typeof value === 'string' && /^https?:\/\/\S+$/.test(value) && value.length < 2000;
// The database keeps at most 1 MB in one record, and the rest of it needs some room.
const MOST_ON_A_PAGE = 900_000;

// Keeps someone's page as a template of theirs. Gives back its id.
export async function addTemplate(uid, { name, description, category, tags, jsonData, thumbnail, isListed }) {
  if (!text(name, 80)) throw no('BAD_REQUEST', 'Give the template a name');
  const nodes = pageOf(jsonData);
  if (!nodes) throw no('BAD_REQUEST', "This page can't be read, so it can't be saved as a template");
  // Whoever uses it has a business of their own to connect.
  for (const { type, props } of Object.values(nodes)) if (type?.resolvedName === 'Booking' && props) props.business = '';
  const page = JSON.stringify(nodes);
  if (Buffer.byteLength(page) > MOST_ON_A_PAGE) {
    throw no('BAD_REQUEST', 'This page is too big to save as a template. Pictures pasted into the page are often why: upload them instead.');
  }
  if (thumbnail && !isLink(thumbnail)) throw no('BAD_REQUEST', 'That picture could not be used. Upload it again.');

  const saved = await saveTemplate({
    name: text(name, 80),
    description: text(description, 500),
    category: text(category, 40) || 'other',
    tags: (Array.isArray(tags) ? tags : []).map((tag) => text(tag, 30)).filter(Boolean).slice(0, 10),
    jsonData: page,
    thumbnail: thumbnail || '',
    createdBy: uid,
    creatorDisplayName: await makerName(uid),
    isListed: isListed === true
  });
  if (!saved.success) throw new Error(saved.error);
  return saved.id;
}
