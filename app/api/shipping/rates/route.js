import { NextResponse } from 'next/server';
import { readJson, requireUser } from '@/lib/routeGuard';
const { assertEnv, getShippoClientForUserId } = require('@/lib/shippo');

export async function POST(req) {
  try {
    const body = await readJson(req);
    const { user, response } = await requireUser(req, body.userId);
    if (response) return response;
    assertEnv();
    const {
      address_from,
      address_to,
      parcels,
      carrier_accounts, // optional list to limit carriers
      async = false
    } = body;

    if (!address_from || !address_to || !parcels?.length) {
      return NextResponse.json({ error: 'address_from, address_to, parcels[] required' }, { status: 400 });
    }

  const shippo = await getShippoClientForUserId(user.uid);

    // Create shipment and get rates
    const shipment = await shippo.shipment.create({
      address_from,
      address_to,
      parcels,
      carrier_accounts,
      async,
    });

    return NextResponse.json({ shipmentId: shipment.object_id, rates: shipment.rates || [] });
  } catch (e) {
    console.error('Shippo rates error:', e);
    return NextResponse.json({ error: e.message || 'Failed to get rates' }, { status: 500 });
  }
}
