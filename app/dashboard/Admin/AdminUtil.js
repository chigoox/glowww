import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { AUTH } from '@/Firebase';
import { db } from '@/lib/firebase';
import { askServer } from '@/lib/authFetch';
import { namesOf } from '@/lib/productForm';

// Each collection also lists its products, so a saved product is added to and
// taken out of those lists to match.
async function updateCollections(uid, productId, chosen) {
  const user = doc(db, 'users', uid);
  const saved = (await getDoc(user)).data()?.siteInfo?.collections;
  const collections = (Array.isArray(saved) ? saved : []).map((collection) => {
    const others = (collection?.productIds || []).filter((id) => id !== productId);
    return { ...collection, productIds: chosen.includes(collection?.name) ? [...others, productId] : others };
  });
  if (collections.length) await updateDoc(user, { 'siteInfo.collections': collections });
}

// A saved product with what it costs the seller, which is kept apart from the
// product because anyone can read that. Products last saved before then still
// carry their own.
export async function productToEdit(product) {
  const cost = await getDoc(doc(db, 'products', product.id, 'private', 'cost'));
  return cost.exists() ? { ...product, metadata: { ...product.metadata, costPerItem: cost.data().costPerItem } } : product;
}

export async function saveProduct(product) {
  const { id } = await askServer('POST', product.id ? '/api/UpdateProduct' : '/api/CreateProduct', { productData: product });
  // The product is saved by now, so this must not be reported as a failure to save it.
  await updateCollections(AUTH.currentUser.uid, id, namesOf(product.metadata?.collections)).catch(console.error);
}
