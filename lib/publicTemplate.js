// What other people may see of a template, and what its maker is called there.
import { adminDb } from '@/lib/firebaseAdmin';

const ANONYMOUS = 'Community member';
const nameOrAnonymous = (name) => (name && !String(name).includes('@') ? name : ANONYMOUS);

export async function makerName(uid) {
  const profile = (await adminDb.collection('users').doc(uid).get()).data() || {};
  return nameOrAnonymous(profile.displayName || profile.fullName || profile.username);
}

// Null when this viewer may not see it. Older templates and comments were saved
// with an email address as the person's name, so those are hidden here.
export function publicTemplate(template, viewerId) {
  if (template.isListed !== true && (!viewerId || template.createdBy !== viewerId)) return null;
  return {
    ...template,
    creatorDisplayName: nameOrAnonymous(template.creatorDisplayName),
    comments: (template.comments || []).map((comment) => ({ ...comment, userDisplayName: nameOrAnonymous(comment.userDisplayName) }))
  };
}
