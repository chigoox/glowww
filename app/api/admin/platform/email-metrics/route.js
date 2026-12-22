import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/routeGuard';
import { daysIn, emailRates, emailsSince } from '@/lib/platformNumbers';
import { platformFailure } from '@/lib/platformFailure';

export async function GET(request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  try {
    const days = daysIn(new URL(request.url).searchParams.get('range'));
    const emails = await emailsSince(new Date(Date.now() - days * 24 * 60 * 60 * 1000));
    // Without this setting nobody tells us what arrived, so a rate of 0 would mean nothing.
    return NextResponse.json({ ok: true, metrics: emailRates(emails), reports: Boolean(process.env.POSTMARK_WEBHOOK_SECRET) });
  } catch (error) {
    return platformFailure('The email numbers could not be loaded', error);
  }
}
