import { NextResponse } from 'next/server';
import { BetaAnalyticsDataClient } from '@google-analytics/data';
import { adminDb } from '@/lib/firebaseAdmin';
import { findSite } from '@/lib/publicSites';
import { isAdminUser, refuse, requireUser } from '@/lib/routeGuard';

// Ensure Node runtime for GA Data API
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Expects env:
// GA_PROPERTY_ID: e.g. 'properties/123456789'
// GA_SA_CLIENT_EMAIL, GA_SA_PRIVATE_KEY

function getGaClient() {
  // Accept either a raw numeric ID (e.g. 123456789) or full path (properties/123456789)
  const rawProperty = process.env.GA_PROPERTY_ID;
  const clientEmail = process.env.GA_SA_CLIENT_EMAIL;
  const privateKey = (process.env.GA_SA_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  const projectId = process.env.GA_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  
  if (!rawProperty || !clientEmail || !privateKey) {
    console.log('Missing GA credentials:', { 
      hasProperty: !!rawProperty, 
      hasEmail: !!clientEmail, 
      hasKey: !!privateKey,
      hasProject: !!projectId
    });
    return null;
  }
  
  const propertyId = String(rawProperty).startsWith('properties/')
    ? String(rawProperty)
    : `properties/${String(rawProperty).trim()}`;
    
  try {
    const client = new BetaAnalyticsDataClient({
      projectId: projectId,
      credentials: {
        client_email: clientEmail,
        private_key: privateKey,
        type: 'service_account',
        project_id: projectId,
      },
    });
    return { client, propertyId };
  } catch (error) {
    console.error('Failed to create GA client:', error);
    return null;
  }
}

// The username in the address must be the caller's, and nobody else's: people
// choose their own, so a name held by two accounts proves nothing.
async function ownsUsername(user, username) {
  const holders = await adminDb.collection('users').where('username', '==', String(username).toLowerCase()).limit(2).get();
  return holders.size === 1 && holders.docs[0].id === user.uid;
}

const exactly = (fieldName, value) => ({ filter: { fieldName, stringFilter: { value: String(value) } } });
const metric = (row, index = 0) => Number(row?.metricValues?.[index]?.value || 0);
const label = (row, fallback) => row.dimensionValues?.[0]?.value || fallback;

const KPIS = ['totalUsers', 'newUsers', 'sessions', 'engagedSessions', 'engagementRate', 'averageSessionDuration', 'bounceRate'];

export async function GET(req, { params }) {
  const { username, site } = await params;
  const { user, response } = await requireUser(req);
  if (response) return response;
  if (!(await ownsUsername(user, username)) && !(await isAdminUser(user))) {
    return refuse('FORBIDDEN_SITE', 'This site belongs to another account');
  }

  const ga = getGaClient();
  if (!ga) {
    return NextResponse.json({ ok: false, code: 'NOT_SET_UP', error: 'Visitor numbers are not set up yet' });
  }

  // Every report is narrowed to this site. If Google can't do that, the answer
  // is nothing: numbers for the whole platform would be wrong and not theirs.
  // Visits are recorded under the site's name; the address may carry its subdomain.
  const name = (await findSite(username, site))?.name || site;
  const thisSite = [exactly('customUser:username', username), exactly('customUser:site_name', name)];
  const report = async (request, { views = true } = {}) => {
    try {
      const [result] = await ga.client.runReport({
        property: ga.propertyId,
        dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
        metrics: [{ name: 'eventCount' }],
        ...request,
        dimensionFilter: { andGroup: { expressions: views ? [exactly('eventName', 'page_view'), ...thisSite] : thisSite } },
      });
      return result.rows || [];
    } catch (error) {
      console.error('Site analytics report failed:', error?.message);
      return [];
    }
  };
  const mostViewed = [{ metric: { metricName: 'eventCount' }, desc: true }];

  const [total, byDate, totals, topPages, byDevice] = await Promise.all([
    report({}),
    report({ dimensions: [{ name: 'date' }], orderBys: [{ dimension: { dimensionName: 'date' } }] }),
    report({ metrics: KPIS.map((name) => ({ name })) }, { views: false }),
    report({ dimensions: [{ name: 'pageTitle' }], orderBys: mostViewed, limit: 10 }),
    report({ dimensions: [{ name: 'deviceCategory' }], orderBys: mostViewed }),
  ]);

  return NextResponse.json({
    ok: true,
    totalViews: metric(total[0]),
    series: byDate.map((row) => ({ date: label(row), views: metric(row) })),
    kpis: Object.fromEntries(KPIS.map((name, index) => [name, metric(totals[0], index)])),
    pages: topPages.map((row) => ({ title: label(row, '(untitled)'), views: metric(row) })),
    devices: byDevice.map((row) => ({ category: label(row, 'unknown'), views: metric(row) })),
    // Not collected yet.
    countries: [], traffic: [], events: [], items: [], referrers: [],
  });
}
