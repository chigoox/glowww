export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { adminDb } from '@/lib/firebaseAdmin';
import { readConnectState } from '@/lib/connectState';
import { withQuery } from '@/lib/returnPath';

export async function GET(request) {
  const { origin, searchParams } = new URL(request.url);
  const goTo = (path, params) => Response.redirect(`${origin}${withQuery(path, params)}`);

  const started = readConnectState({ request, provider: 'paypal', state: searchParams.get('state') });
  if (!started) return goTo('/dashboard', { connect: 'paypal_error', reason: 'expired' });

  // merchantIdInPayPal is the account; merchantId only echoes our own tracking id.
  const merchantIdInPayPal = searchParams.get('merchantIdInPayPal');
  if (!merchantIdInPayPal) return goTo('/dashboard', { connect: 'paypal_error', reason: 'missing_account' });

  try {
    const now = new Date().toISOString();
    await adminDb.collection('paypal_connect').doc(started.uid).set({
      merchantIdInPayPal,
      updatedAt: now,
      createdAt: now
    }, { merge: true });
    return goTo(started.returnPath, { connect: 'paypal_success' });
  } catch (e) {
    console.error('paypal connect callback error', e);
    return goTo('/dashboard', { connect: 'paypal_error', reason: 'failed' });
  }
}
