import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/routeGuard';
import { dayByDay, daysIn, emailsSince, everySite, everyUser } from '@/lib/platformNumbers';
import { platformFailure } from '@/lib/platformFailure';

export async function GET(request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  try {
    const range = new URL(request.url).searchParams.get('range');
    const users = await everyUser();
    const [sites, emails] = await Promise.all([
      everySite(users),
      emailsSince(new Date(Date.now() - (daysIn(range) + 1) * 24 * 60 * 60 * 1000))
    ]);
    return NextResponse.json({ ok: true, series: dayByDay(range, { sites, users, emails }) });
  } catch (error) {
    return platformFailure('The daily numbers could not be loaded', error);
  }
}
