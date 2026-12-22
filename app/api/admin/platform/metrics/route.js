import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/routeGuard';
import { daysIn, emailsSince, everySite, everyUser, latest } from '@/lib/platformNumbers';
import { platformFailure } from '@/lib/platformFailure';

export async function GET(request) {
  const { response } = await requireAdmin(request);
  if (response) return response;
  try {
    const since = new Date(Date.now() - daysIn(new URL(request.url).searchParams.get('range')) * 24 * 60 * 60 * 1000);
    const users = await everyUser();
    const [sites, emails, visits] = await Promise.all([everySite(users), emailsSince(since), visitsSince(since)]);
    const isNew = ({ createdAt }) => createdAt && new Date(createdAt.toDate?.() || createdAt) >= since;

    return NextResponse.json({
      ok: true,
      metrics: {
        totalSites: sites.length,
        publishedSites: sites.filter((s) => s.status === 'published').length,
        newSites: sites.filter(isNew).length,
        totalUsers: users.length,
        newUsers: users.filter(isNew).length,
        totalVisitors: visits?.totalUsers ?? null,
        totalPageViews: visits?.totalPageViews ?? null,
        analyticsSource: visits ? 'google-analytics' : null
      },
      topSites: busiest(sites, visits?.siteBreakdown || []),
      recentActivity: latest({ sites, users, emails }, 12)
    });
  } catch (error) {
    return platformFailure('The platform numbers could not be loaded', error);
  }
}

// Visits are counted by Google Analytics alone, so without it there are none to show.
async function visitsSince(since) {
  const { getPlatformAnalyticsBySite } = await import('@/lib/googleAnalytics');
  const visits = await getPlatformAnalyticsBySite(since, new Date()).catch(() => null);
  return visits?.success ? visits : null;
}

function busiest(sites, breakdown) {
  const viewsOf = Object.fromEntries(breakdown.map(({ siteId, pageViews }) => [siteId, pageViews]));
  return sites
    .filter((s) => viewsOf[s.id])
    .map(({ id, name, username, thumbnail }) => ({ id, name, username, thumbnail, totalViews: viewsOf[id] }))
    .sort((a, b) => b.totalViews - a.totalViews)
    .slice(0, 10);
}
