export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { createConnectState } from '@/lib/connectState';
import { readJson, requireUser } from '@/lib/routeGuard';

export async function POST(request) {
  const body = await readJson(request);
  const { user, response } = await requireUser(request, body.userId);
  if (response) return response;

  const clientId = process.env.STRIPE_CONNECT_CLIENT_ID;
  if (!clientId) {
    return Response.json({ error: 'Stripe Connect not configured: missing STRIPE_CONNECT_CLIENT_ID' }, { status: 400 });
  }

  try {
    const { state, setCookie } = createConnectState({
      request, provider: 'stripe', uid: user.uid, returnUrl: body.returnUrl
    });
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      scope: 'read_write',
      redirect_uri: process.env.STRIPE_CONNECT_REDIRECT_URL || `${new URL(request.url).origin}/api/connect/stripe/oauth/callback`,
      state
    });
    return Response.json(
      { url: `https://connect.stripe.com/oauth/authorize?${params}` },
      { headers: { 'Set-Cookie': setCookie } }
    );
  } catch (e) {
    return Response.json({ error: e.message || 'Stripe Connect start failed' }, { status: 500 });
  }
}
