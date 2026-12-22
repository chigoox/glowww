import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebaseAdmin';
import { db, doc, updateDoc } from '@/lib/serverFirestore';
import { requireAdmin } from '@/lib/routeGuard';

export async function POST(request) {
  try {
    
    const { user, response } = await requireAdmin(request);
    if (response) return response;

    const { userId, newTier } = await request.json();

    if (!userId || !newTier) {
      return NextResponse.json({ error: 'Missing userId or newTier' }, { status: 400 });
    }

    // Validate tier
    const validTiers = ['free', 'pro', 'business', 'admin'];
    if (!validTiers.includes(newTier)) {
      return NextResponse.json({ error: 'Invalid tier' }, { status: 400 });
    }

    // Update user document in Firestore
    const userDocRef = doc(db, 'users', userId);
    await updateDoc(userDocRef, {
      tier: newTier,
      subscriptionTier: newTier, // Update both for compatibility
      'subscription.plan': newTier,
      tierUpdatedAt: new Date(),
      tierUpdatedBy: user.uid
    });

    // Update Firebase Auth custom claims if admin SDK is available
    if (adminAuth) {
      try {
        const customClaims = {
          tier: newTier,
          subscriptionTier: newTier
        };
        
        // Add admin privileges for admin tier
        if (newTier === 'admin') {
          customClaims.admin = true;
          customClaims.platformAdmin = true;
        }
        
        await adminAuth.setCustomUserClaims(userId, customClaims);
      } catch (claimsError) {
        console.error('Failed to set custom claims:', claimsError);
        // Don't fail the request if claims update fails
      }
    }

    return NextResponse.json({
      ok: true,
      message: `User tier updated to ${newTier}`
    });

  } catch (error) {
    console.error('Error updating user tier:', error);
    return NextResponse.json({ 
      error: 'Failed to update user tier',
      details: error.message 
    }, { status: 500 });
  }
}
