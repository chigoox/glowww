import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/routeGuard';
import { everySite, everyUser } from '@/lib/platformNumbers';
import { platformFailure } from '@/lib/platformFailure';

const text = (value) => value?.toDate?.()?.toISOString() || value || null;

export async function GET(request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  try {
    const people = await everyUser();
    const sites = await everySite(people);
    const users = people
      .map((u) => ({
        uid: u.uid,
        username: u.username,
        displayName: u.displayName,
        email: u.email,
        photoURL: u.photoURL,
        tier: u.tier || u.subscriptionTier || u.subscription?.plan || 'free',
        siteCount: sites.filter((s) => s.userId === u.uid).length,
        createdAt: text(u.createdAt)
      }))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return NextResponse.json({ ok: true, users });
  } catch (error) {
    return platformFailure('The people could not be loaded', error);
  }
}
