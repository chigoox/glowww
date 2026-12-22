import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/routeGuard';
const { assertEnv, getShippoClientForUserId } = require('@/lib/shippo');

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const { user, response } = await requireUser(req, searchParams.get('userId'));
    if (response) return response;
    assertEnv();
  const carrier = searchParams.get('carrier');
    const tracking_number = searchParams.get('tracking_number');
    if (!carrier || !tracking_number) {
      return NextResponse.json({ error: 'carrier and tracking_number required' }, { status: 400 });
    }
  const shippo = await getShippoClientForUserId(user.uid);
    const tracking = await shippo.track.get_status(carrier, tracking_number);
    return NextResponse.json(tracking);
  } catch (e) {
    console.error('Shippo tracking error:', e);
    return NextResponse.json({ error: e.message || 'Failed to get tracking' }, { status: 500 });
  }
}
