// The browser library's Firestore calls, made with the server's own access.
//
// Server routes import from here instead of 'firebase/firestore'. That library
// has no login on the server, so it only works while the database is open to
// everyone. This reaches the database whatever the access rules say, so a route
// must check who is asking before it calls anything here.
import { AggregateField, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebaseAdmin';

export { Timestamp };

// Stands for the database in doc(db, …) and collection(db, …).
export const db = { server: true };

function resolve(parent, ids) {
  if (parent === db && !adminDb) {
    throw new Error('The server has no database key. Set FIREBASE_SERVICE_ACCOUNT_BASE64.');
  }
  // An id with a slash in it would point at somebody else's record.
  if (!ids.every((id) => typeof id === 'string' && id && !id.includes('/') && id !== '.' && id !== '..')) {
    throw new Error('Not a usable record id');
  }
  return parent === db ? adminDb : parent;
}

const walk = (start, ids) => ids.reduce((at, id) => (typeof at.collection === 'function' ? at.collection(id) : at.doc(id)), start);

export const doc = (parent, ...ids) => (ids.length ? walk(resolve(parent, ids), ids) : parent.doc());
export const collection = (parent, ...ids) => walk(resolve(parent, ids), ids);
export const collectionGroup = (parent, name) => resolve(parent, [name]).collectionGroup(name);

export const query = (source, ...steps) => steps.reduce((q, step) => step(q), source);
export const where = (field, op, value) => (q) => q.where(field, op, value);
export const orderBy = (field, direction) => (q) => q.orderBy(field, direction);
export const limit = (count) => (q) => q.limit(count);
export const startAfter = (...after) => (q) => q.startAfter(...after.map((item) => item?.original ?? item));

// Here `exists` is a property; in the browser library it is a function.
const snapshot = (original) => ({
  id: original.id,
  ref: original.ref,
  exists: () => original.exists,
  data: () => original.data(),
  original
});

export const getDoc = async (ref) => snapshot(await ref.get());
export async function getDocs(source) {
  const docs = (await source.get()).docs.map(snapshot);
  return { docs, size: docs.length, empty: docs.length === 0, forEach: (visit) => docs.forEach((d) => visit(d)) };
}
export const getCountFromServer = (source) => source.count().get();
export const getAggregateFromServer = (source, spec) => source.aggregate(spec).get();

export const setDoc = (ref, data, options) => (options ? ref.set(data, options) : ref.set(data));
export const updateDoc = (ref, data) => ref.update(data);
export const addDoc = (ref, data) => ref.add(data);
export const deleteDoc = (ref) => ref.delete();

export const serverTimestamp = () => FieldValue.serverTimestamp();
export const increment = (by) => FieldValue.increment(by);
export const arrayUnion = (...items) => FieldValue.arrayUnion(...items);
export const arrayRemove = (...items) => FieldValue.arrayRemove(...items);
export const count = () => AggregateField.count();
export const sum = (field) => AggregateField.sum(field);
export const average = (field) => AggregateField.average(field);
