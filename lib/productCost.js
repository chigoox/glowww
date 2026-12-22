// What a product costs its seller. Anyone can read a product, so its cost is
// kept beside it, where the database rules let only the seller look.
import { FieldValue } from 'firebase-admin/firestore';

const costRef = (productRef) => productRef.collection('private').doc('cost');

// Writes the product to `ref` without its cost, and the cost to its own place.
// `existing` is the saved product, from before costs were kept apart perhaps.
export async function writeProduct(db, ref, { metadata, ...product }, existing) {
  const { costPerItem = existing?.metadata?.costPerItem, ...shown } = metadata || {};
  const onRecord = existing?.metadata?.costPerItem !== undefined;
  const batch = db.batch();
  batch.set(ref, {
    ...product,
    ...(metadata || onRecord ? { metadata: { ...shown, ...(onRecord ? { costPerItem: FieldValue.delete() } : {}) } } : {})
  }, { merge: true });
  if (costPerItem !== undefined) batch.set(costRef(ref), { costPerItem });
  await batch.commit();
}

// Products saved before costs were kept apart still show theirs. This moves
// them, and says how many there were.
export async function hideSavedCosts(db, { onlyCount = false } = {}) {
  const { docs } = await db.collection('products').get();
  const open = docs.filter((product) => product.data().metadata?.costPerItem !== undefined);
  if (!onlyCount) for (const product of open) await writeProduct(db, product.ref, {}, product.data());
  return open.length;
}
