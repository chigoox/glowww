import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { requireAdmin } from '@/lib/routeGuard';

// Each service, the settings it cannot work without, and what stops when they are missing.
const SERVICES = [
  ['Email', ['POSTMARK_TOKEN_PLATFORM_TRANS', 'POSTMARK_TOKEN_SITES_TRANS'], 'No email can be sent'],
  ['Email delivery reports', ['POSTMARK_WEBHOOK_SECRET'], 'Bounces and opens are not recorded'],
  ['Payments', ['STRIPE_SECRET_KEY'], 'Nobody can pay'],
  ['Payment updates', ['STRIPE_WEBHOOK_SECRET'], 'Orders and plans do not update after payment'],
  ['Visitor numbers', ['GA_SA_CLIENT_EMAIL', 'GA_SA_PRIVATE_KEY', 'GA_PROPERTY_ID'], 'Visits are not shown'],
  ['AI writing', ['OPENAI_API_KEY'], 'Pages cannot be written by AI']
];

export async function GET(request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  return NextResponse.json({
    ok: true,
    health: {
      timestamp: new Date().toISOString(),
      services: [await database(), ...SERVICES.map(configured)]
    }
  });
}

async function database() {
  const start = Date.now();
  try {
    await adminDb.collection('health').limit(1).get();
    return { name: 'Database', status: 'ready', detail: `Answered in ${Date.now() - start} ms` };
  } catch (error) {
    console.error('The database did not answer:', error);
    return { name: 'Database', status: 'down', detail: 'Did not answer' };
  }
}

function configured([name, settings, without]) {
  const missing = settings.filter((setting) => !process.env[setting]);
  return missing.length
    ? { name, status: 'not set up', detail: `${without}. Missing: ${missing.join(', ')}` }
    : { name, status: 'ready', detail: 'Set up' };
}
