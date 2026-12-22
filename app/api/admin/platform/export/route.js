import { requireAdmin, refuse } from '@/lib/routeGuard';
import { everySite, everyUser, emailsSince, toCsv } from '@/lib/platformNumbers';
import { platformFailure } from '@/lib/platformFailure';
import { planOf } from '@/lib/subscriptions';

const FILES = {
  sites: async () => toCsv(
    ['Site ID', 'Name', 'Username', 'Status', 'Web address', 'Custom domain', 'Created', 'Updated'],
    (await everySite(await everyUser())).map((s) => [s.id, s.name, s.username, s.status, s.subdomain, s.customDomain, s.createdAt, s.updatedAt])
  ),
  users: async () => toCsv(
    ['User ID', 'Username', 'Name', 'Email', 'Plan', 'Joined'],
    (await everyUser()).map((u) => [u.uid, u.username, u.displayName, u.email, planOf(u).tier, u.createdAt])
  ),
  emails: async () => toCsv(
    ['Email ID', 'To', 'Subject', 'Status', 'Sent', 'Opens', 'Clicks'],
    (await emailsSince(new Date(0))).map((m) => [m.id, m.to, m.subject, m.status, m.createdAt, m.opensCount || 0, m.clicksCount || 0])
  )
};

// GET /api/admin/platform/export?type=sites|users|emails
export async function GET(request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  const type = new URL(request.url).searchParams.get('type') || 'sites';
  if (!Object.hasOwn(FILES, type)) return refuse('BAD_REQUEST', 'Choose sites, users or emails');
  try {
    return new Response(await FILES[type](), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="platform-${type}.csv"` }
    });
  } catch (error) {
    return platformFailure('The file could not be made', error);
  }
}
