// Suggesting templates: what someone has looked at, and what to show them next.
import { db, collection, doc, getDocs, setDoc, query, orderBy, limit, serverTimestamp } from '#firestore';

const activityOf = (userId) => collection(db, 'users', userId, 'templateActivity');

// type: view, download, save, search, favorite, …
export const trackUserInteraction = async (userId, { type, templateId, collectionId, category, tags, searchQuery, metadata }) => {
  try {
    await setDoc(doc(activityOf(userId)), {
      type,
      templateId: templateId || null,
      collectionId: collectionId || null,
      category: category || null,
      tags: tags || [],
      searchQuery: searchQuery || null,
      metadata: metadata || {},
      timestamp: serverTimestamp(),
      createdAt: new Date()
    });
    return { success: true };
  } catch (error) {
    console.error('Error tracking user interaction:', error);
    return { success: false, error: error.message };
  }
};

export const recentInteractions = async (userId) =>
  (await getDocs(query(activityOf(userId), orderBy('timestamp', 'desc'), limit(100)))).docs.map((activity) => activity.data());

const tally = (words) => words.filter(Boolean).reduce((counts, word) => {
  const key = String(word).toLowerCase();
  return { ...counts, [key]: (counts[key] || 0) + 1 };
}, {});

// Best first. A category someone keeps opening counts most, then the ones we picked,
// then shared tags, then how popular and well rated the template is.
export function rankTemplates(templates, interactions) {
  const categories = tally(interactions.map(({ category }) => category));
  const tags = tally(interactions.flatMap((interaction) => interaction.tags || []));

  return templates
    .map((template) => {
      const inCategory = Math.min(categories[String(template.category).toLowerCase()] || 0, 5) * 10;
      const inTags = Math.min((template.tags || []).reduce((sum, tag) => sum + (tags[String(tag).toLowerCase()] || 0), 0), 5) * 4;
      const popularity = Math.log2(1 + (template.downloadCount || 0) + (template.usageCount || 0)) + (template.averageRating || 0);
      const picked = template.isFeatured ? 30 : 0;
      const [recommendationType, recommendationReason] = inCategory ? ['category', `Based on your interest in ${template.category}`]
        : picked ? ['featured', 'Picked by our team']
        : inTags ? ['tags', 'Similar to templates you opened']
          : ['trending', 'Popular right now'];
      return { ...template, recommendationType, recommendationReason, recommendationScore: inCategory + picked + inTags + popularity };
    })
    .sort((a, b) => b.recommendationScore - a.recommendationScore);
}
