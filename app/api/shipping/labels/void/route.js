import { NextResponse } from 'next/server';
import { readJson, requireUser } from '@/lib/routeGuard';
const { assertEnv, getShippoClientForUserId } = require('@/lib/shippo');

// Void a label/transaction
export async function POST(req) {
  try {
    const body = await readJson(req);
    const { user, response } = await requireUser(req, body.userId);
    if (response) return response;
    assertEnv();
  const { transaction_id } = body;
    if (!transaction_id) return NextResponse.json({ error: 'transaction_id required' }, { status: 400 });

  const shippo = await getShippoClientForUserId(user.uid);
    const result = await shippo.transaction.void(transaction_id);
    return NextResponse.json(result);
  } catch (e) {
    console.error('Shippo label void error:', e);
    return NextResponse.json({ error: e.message || 'Failed to void label' }, { status: 500 });
  }
}
