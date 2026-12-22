export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { createConnectState } from '@/lib/connectState';
import { readJson, requireUser } from '@/lib/routeGuard';

const apiBase = () => (process.env.PAYPAL_ENV === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');

async function getAccessToken() {
  const auth = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString('base64');
  const res = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: { 'Authorization': `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials'
  });
  if (!res.ok) throw new Error('Failed to get PayPal token');
  return (await res.json()).access_token;
}

export async function POST(request) {
  const body = await readJson(request);
  const { user, response } = await requireUser(request, body.userId);
  if (response) return response;

  try {
    const { state, setCookie } = createConnectState({
      request, provider: 'paypal', uid: user.uid, returnUrl: body.returnUrl
    });
    const callbackUrl = `${new URL(request.url).origin}/api/connect/paypal/callback?state=${encodeURIComponent(state)}`;
    const sendTo = (url) => Response.json({ url }, { headers: { 'Set-Cookie': setCookie } });

    // If you have a pre-generated partner referral URL, use it
    if (process.env.PAYPAL_PARTNER_REFERRAL_URL) {
      const params = new URLSearchParams({
        partnerClientId: process.env.PAYPAL_CLIENT_ID,
        trackingId: user.uid,
        sellerNonce: user.uid,
        returnToPartnerUrl: callbackUrl
      });
      return sendTo(`${process.env.PAYPAL_PARTNER_REFERRAL_URL}&${params}`);
    }

    // Otherwise create a partner referral
    const missing = ['PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET', 'PAYPAL_ENV'].filter((name) => !process.env[name]);
    if (missing.length) {
      return Response.json({ error: `PayPal not configured: missing ${missing.join(', ')}` }, { status: 400 });
    }
    const accessToken = await getAccessToken();
    const referralRes = await fetch(`${apiBase()}/v2/customer/partner-referrals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        tracking_id: user.uid,
        partner_config_override: {
          return_url: callbackUrl,
          return_url_description: 'Return to app'
        },
        operations: [
          {
            operation: 'API_INTEGRATION',
            api_integration_preference: {
              rest_api_integration: {
                integration_method: 'PAYPAL',
                integration_type: 'THIRD_PARTY',
                third_party_details: {
                  features: ['PAYMENT', 'REFUND']
                }
              }
            }
          }
        ],
        products: ['PPCP']
      })
    });
    const referral = await referralRes.json();
    const link = referral.links?.find(l => l.rel === 'action_url')?.href;
    if (!link) throw new Error('No referral link');
    return sendTo(link);
  } catch (e) {
    return Response.json({ error: e.message || 'PayPal start failed' }, { status: 500 });
  }
}
