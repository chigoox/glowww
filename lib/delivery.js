// Where a shop delivers and what it charges. Kept on sellers/{uid}, which only
// the server reads. The defaults hold until the seller saves their own.
import { adminDb } from '@/lib/firebaseAdmin';
import { COUNTRY_CODES } from '@/lib/countries';

export const DELIVERY_DEFAULTS = { countries: ['US'], price: 0 };

const seller = (uid) => adminDb.collection('sellers').doc(uid);

export async function deliveryOf(sellerUserId) {
  return { ...DELIVERY_DEFAULTS, ...(await seller(sellerUserId).get()).data()?.delivery };
}

// `price` is in cents, once per order.
export async function saveDelivery(sellerUserId, { countries, price }) {
  const delivery = { countries: COUNTRY_CODES.filter((code) => countries.includes(code)), price };
  await seller(sellerUserId).set({ delivery }, { merge: true });
  return delivery;
}
