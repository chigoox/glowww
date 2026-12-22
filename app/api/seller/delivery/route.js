import { COUNTRY_CODES } from '@/lib/countries';
import { deliveryOf, saveDelivery } from '@/lib/delivery';
import { readJson, refuse, requireUser } from '@/lib/routeGuard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRICE_LIMIT = 100000; // cents
const failed = (error, message) => {
  console.error('Delivery settings:', error);
  return Response.json({ ok: false, error: message }, { status: 500 });
};

// Where the signed-in seller delivers, and what it costs per order in cents.
export async function GET(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  try {
    return Response.json({ ok: true, ...await deliveryOf(user.uid) });
  } catch (error) {
    return failed(error, 'Your delivery settings could not be loaded');
  }
}

// Body: { countries: ['US', …], price }
export async function PUT(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const { countries, price } = await readJson(request);
  if (!Array.isArray(countries) || !countries.length) return refuse('BAD_REQUEST', 'Choose at least one country');
  if (!countries.every((code) => COUNTRY_CODES.includes(code))) return refuse('BAD_REQUEST', 'We do not know one of those countries');
  if (!Number.isInteger(price) || price < 0 || price > PRICE_LIMIT) return refuse('BAD_REQUEST', 'Enter a delivery price from 0 to 1,000');
  try {
    return Response.json({ ok: true, ...await saveDelivery(user.uid, { countries, price }) });
  } catch (error) {
    return failed(error, 'Your delivery settings could not be saved');
  }
}
