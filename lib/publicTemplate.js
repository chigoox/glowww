// What other people may see of a template, and what its maker is called there.
import { adminDb } from '@/lib/firebaseAdmin';

const ANONYMOUS = 'Community member';
export const nameOrAnonymous = (name) => (name && !String(name).includes('@') ? name : ANONYMOUS);

export async function makerName(uid) {
  const profile = (await adminDb.collection('users').doc(uid).get()).data() || {};
  return nameOrAnonymous(profile.displayName || profile.fullName || profile.username);
}

// Null when this viewer may not see it. Older templates and comments were saved
// with an email address as the person's name, so those are hidden here. What an
// admin said about a template is for its maker alone, and so is what is on a priced
// one: there is no way to pay for it yet.
export function publicTemplate({ reviewNotes, moderatedBy, moderatedAt, jsonData, ...template }, viewerId) {
  const isMaker = Boolean(viewerId) && template.createdBy === viewerId;
  if (!isMaker && (template.isListed !== true || template.isActive === false)) return null;
  return {
    ...template,
    ...(isMaker && reviewNotes ? { reviewNotes } : {}),
    ...(isMaker || !(template.price > 0) ? { jsonData } : {}),
    creatorDisplayName: nameOrAnonymous(template.creatorDisplayName),
    comments: (template.comments || []).map((comment) => ({ ...comment, userDisplayName: nameOrAnonymous(comment.userDisplayName) }))
  };
}
