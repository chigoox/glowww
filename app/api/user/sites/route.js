import { NextResponse } from 'next/server';
import { readJson, refused, requireSelfOrAdmin, requireUser } from '@/lib/routeGuard';
import { createSite, deleteSite, moveSite } from '@/lib/siteRecords';
import { db, collection, getDocs } from '@/lib/serverFirestore';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    
    const { response } = await requireSelfOrAdmin(request, userId);
    if (response) return response;

    if (!userId) {
      return NextResponse.json({ error: 'userId parameter required' }, { status: 400 });
    }

    // Get user's sites
    const sites = await getUserSites(userId);
    
    return NextResponse.json({
      success: true,
      sites,
      count: sites.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error fetching user sites:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Failed to fetch sites',
      details: error.message 
    }, { status: 500 });
  }
}

async function getUserSites(userId) {
  try {
    const sites = [];
    
    // Get sites from user subcollection
    const userSitesSnapshot = await getDocs(collection(db, 'users', userId, 'sites'));
    
    userSitesSnapshot.forEach(siteDoc => {
      const siteData = siteDoc.data();
      sites.push({
        id: siteDoc.id,
        name: siteData.name || 'Untitled',
        description: siteData.description || '',
        subdomain: siteData.subdomain,
        customDomain: siteData.customDomain,
        isPublished: siteData.isPublished || false,
        isMainSite: siteData.isMainSite || false,
        status: siteData.status || 'active',
        createdAt: siteData.createdAt?.toDate?.() || new Date(),
        updatedAt: siteData.updatedAt?.toDate?.() || new Date(),
        analyticsEnabled: siteData.analyticsEnabled !== false
      });
    });
    
    // Sort by creation date (newest first)
    sites.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    return sites;
    
  } catch (error) {
    console.error(`Error fetching sites for user ${userId}:`, error);
    return [];
  }
}

// Runs `work` for whoever is signed in, and turns a refusal into an answer.
const forOwner = (work) => async (request) => {
  const { user, response } = await requireUser(request);
  if (response) return response;
  try {
    return NextResponse.json({ ok: true, ...await work(user.uid, await readJson(request)) });
  } catch (error) {
    return refused(error);
  }
};

export const POST = forOwner(async (uid, body) => ({ site: await createSite(uid, body) }));
export const PATCH = forOwner(async (uid, body) => ({ subdomain: await moveSite(uid, body.siteId, body.subdomain) }));
export const DELETE = forOwner(async (uid, body) => { await deleteSite(uid, body.siteId); });
