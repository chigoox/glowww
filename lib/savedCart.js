import { adminDb } from '@/lib/firebaseAdmin';
import { isDocId } from '@/lib/routeGuard';

// One saved cart per person and site.
export const cartRef = (uid, siteId) => adminDb.collection('users').doc(uid)
  .collection('commerce').doc(isDocId(siteId) ? `cart__${siteId}` : 'activeCart');
