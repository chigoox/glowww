// Emails, drafts and tests are stored together for every business. Site ids are
// public and anyone can put one in their own account, so a site id never decides
// whose record it is: the account saved on the record does.
import { adminDb } from '../firebaseAdmin';
import { isDocId } from '../routeGuard';

// The records in a query result that belong to this person.
export function ownOnly(snap, user) {
  const docs = snap.docs.filter((doc) => doc.data().userId === user.uid);
  return { docs, size: docs.length, empty: docs.length === 0, forEach: (visit) => docs.forEach(visit) };
}

// One record by id, or null when it is missing or someone else's.
export async function ownRecord(collection, id, user) {
  if (!isDocId(id)) return null;
  const snap = await adminDb.collection(collection).doc(id).get();
  return snap.exists && snap.data().userId === user.uid ? snap : null;
}

// A record as JSON, with dates as text a browser can read.
export function plain(doc) {
  const dates = Object.entries(doc.data())
    .filter(([, value]) => typeof value?.toDate === 'function')
    .map(([key, value]) => [key, value.toDate().toISOString()]);
  return { ...doc.data(), ...Object.fromEntries(dates), id: doc.id };
}
