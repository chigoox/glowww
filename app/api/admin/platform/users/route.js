import { NextResponse } from 'next/server';
import { db, collection, getDocs, query, where, orderBy } from '@/lib/serverFirestore';
import { requireAdmin } from '@/lib/routeGuard';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const range = searchParams.get('range') || '30d';
    
    const { response } = await requireAdmin(request);
    if (response) return response;

    // Get all users with enhanced data
    const users = await getAllUsers();

    return NextResponse.json({
      ok: true,
      users
    });

  } catch (error) {
    console.error('Error fetching users data:', error);
    return NextResponse.json({ 
      error: 'Failed to fetch users data',
      details: error.message 
    }, { status: 500 });
  }
}

async function getAllUsers() {
  try {
    const usersQuery = query(
      collection(db, 'users'),
      orderBy('createdAt', 'desc')
    );

    const usersSnapshot = await getDocs(usersQuery);
    const users = [];

    for (const doc of usersSnapshot.docs) {
      const data = doc.data();
      
      // Get sites count for this user
      let siteCount = 0;
      let totalViews = 0;
      try {
        const userSitesQuery = query(
          collection(db, 'sites'),
          where('username', '==', data.username || data.uid)
        );
        const userSitesSnapshot = await getDocs(userSitesQuery);
        siteCount = userSitesSnapshot.size;

        // Calculate total views across all user sites
        for (const siteDoc of userSitesSnapshot.docs) {
          const siteData = siteDoc.data();
          totalViews += siteData.totalViews || 0;
        }
      } catch (siteError) {
        console.log(`Could not fetch sites for user ${doc.id}:`, siteError.message);
      }

      users.push({
        uid: doc.id,
        username: data.username,
        displayName: data.displayName,
        email: data.email,
        photoURL: data.photoURL,
        tier: data.tier || data.subscriptionTier || data.subscription?.plan || 'free',
        subscriptionTier: data.subscriptionTier, // Include for compatibility
        subscription: data.subscription, // Include full subscription object
        siteCount,
        totalViews,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
        lastActiveAt: data.lastActiveAt?.toDate?.()?.toISOString(),
        emailVerified: data.emailVerified || false,
        subscriptionStatus: data.subscriptionStatus || 'active',
        customClaims: data.customClaims || {}
      });
    }

    return users;

  } catch (error) {
    console.error('Error fetching all users:', error);
    throw error;
  }
}
