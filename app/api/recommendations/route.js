import { publicTemplate } from '@/lib/publicTemplate';
import { requireUser } from '@/lib/routeGuard';
import { rankTemplates, recentInteractions } from '@/lib/templateDiscovery';
import { getTemplates } from '@/lib/templateMarketplace';

// GET /api/recommendations?limit= - templates this person is likely to want, best first
export async function GET(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  try {
    const wanted = Math.min(Math.max(parseInt(new URL(request.url).searchParams.get('limit'), 10) || 20, 1), 50);
    // The newest, and the ones we picked however old they are.
    const lists = await Promise.all([getTemplates({ limitCount: 100 }), getTemplates({ limitCount: 50, onlyFeatured: true })]);
    const failed = lists.find(({ success }) => !success);
    if (failed) throw new Error(failed.error);
    const templates = [...new Map(lists.flatMap((list) => list.templates).map((template) => [template.id, template])).values()];
    const listed = templates.map((template) => publicTemplate(template)).filter(Boolean);
    return Response.json({ success: true, recommendations: rankTemplates(listed, await recentInteractions(user.uid)).slice(0, wanted) });
  } catch (error) {
    console.error('Could not suggest templates:', error);
    return Response.json({ success: false, error: 'Could not load suggestions' }, { status: 500 });
  }
}
