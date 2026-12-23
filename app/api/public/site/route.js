import { requireAuth } from '@/lib/apiAuth';
import { openSite } from '@/lib/publicSites';
import { isAdminUser, refused } from '@/lib/routeGuard';

export const runtime = 'nodejs';

// Public: one page of a published site. Its owner, or an admin, may also look at the draft.
export async function GET(request) {
  const { username, site, page, draft } = Object.fromEntries(new URL(request.url).searchParams);
  try {
    return Response.json({
      ok: true,
      ...(await openSite({ username, site, page, draft }, async (found) => {
        const { user } = await requireAuth(request);
        return !!user && (user.uid === found.userId || isAdminUser(user));
      }))
    });
  } catch (error) {
    return refused(error);
  }
}
