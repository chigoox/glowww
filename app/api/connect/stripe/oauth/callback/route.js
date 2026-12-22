export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import Stripe from 'stripe';
import { adminDb } from '@/lib/firebaseAdmin';
import { readConnectState } from '@/lib/connectState';
import { withQuery } from '@/lib/returnPath';

export async function GET(request) {
  const { origin, searchParams } = new URL(request.url);
  const goTo = (path, params) => Response.redirect(`${origin}${withQuery(path, params)}`);

  const error = searchParams.get('error');
  if (error) return goTo('/dashboard', { connect: 'stripe_error', reason: error });

  // Checked before the code is spent, so a bad link never touches an account.
  const started = readConnectState({ request, provider: 'stripe', state: searchParams.get('state') });
  if (!started) return goTo('/dashboard', { connect: 'stripe_error', reason: 'expired' });

  const code = searchParams.get('code');
  if (!code) return new Response('Missing code', { status: 400 });
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_CONNECT_CLIENT_ID) {
    return new Response('Stripe Connect not configured', { status: 500 });
  }
  if (!adminDb) {
    return new Response('Firebase Admin not configured (missing credentials). Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY.', { status: 500 });
  }

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const token = await stripe.oauth.token({ grant_type: 'authorization_code', code });
    const now = new Date().toISOString();
    await adminDb.collection('stripe_connect').doc(started.uid).set({
      accountId: token.stripe_user_id,
      // Stripe may leave these out, and the database refuses `undefined`.
      access_token: token.access_token ?? null,
      refresh_token: token.refresh_token ?? null,
      scope: token.scope ?? null,
      livemode: token.livemode ?? null,
      token_type: token.token_type ?? null,
      publishable_key: token.stripe_publishable_key ?? null,
      updatedAt: now,
      createdAt: now
    }, { merge: true });
    return goTo(started.returnPath, { connect: 'stripe_success' });
  } catch (e) {
    console.error('stripe connect callback error', e);
    return goTo('/dashboard', { connect: 'stripe_error', reason: 'failed' });
  }
}
