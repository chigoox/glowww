import { NextResponse } from 'next/server';
import { requireSelfOrAdmin } from '@/lib/routeGuard';
import { db, doc, getDoc } from '@/lib/serverFirestore';
import { generateSiteTrackingCode, getAnalyticsSetupStatus } from '@/lib/userAnalytics';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get('siteId');
    const userId = searchParams.get('userId');
    
    const { response } = await requireSelfOrAdmin(request, userId);
    if (response) return response;

    // Get analytics setup status
    const setupStatus = getAnalyticsSetupStatus();
    
    if (!setupStatus.isConfigured) {
      return NextResponse.json({
        success: false,
        error: 'Google Analytics not configured on platform',
        setupStatus
      });
    }

    let trackingCode = null;
    let siteInfo = null;

    if (siteId && userId) {
      // Get site information
      try {
        const siteDoc = await getDoc(doc(db, 'users', userId, 'sites', siteId));
        
        if (siteDoc.exists()) {
          const siteData = siteDoc.data();
          siteInfo = {
            id: siteDoc.id,
            name: siteData.name || 'Untitled',
            domain: siteData.customDomain || siteData.subdomain,
            status: siteData.status
          };

          // Generate tracking code
          trackingCode = generateSiteTrackingCode({
            siteId,
            userId,
            siteName: siteData.name || 'Untitled'
          });
        } else {
          return NextResponse.json({
            success: false,
            error: 'Site not found'
          }, { status: 404 });
        }
      } catch (error) {
        console.error('Error fetching site data:', error);
        return NextResponse.json({
          success: false,
          error: 'Error fetching site data'
        }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      setupStatus,
      siteInfo,
      trackingCode,
      instructions: {
        title: 'Add Analytics Tracking to Your Site',
        steps: [
          'Copy the tracking code below',
          'Add it to the <head> section of your site',
          'Analytics data will appear within 24-48 hours',
          'Use trackSiteEvent() function for custom event tracking'
        ],
        customEvents: {
          example: "trackSiteEvent('button_click', { button_name: 'Contact Us' });",
          parameters: [
            'button_click - Track button interactions',
            'form_submit - Track form submissions',
            'file_download - Track file downloads',
            'video_play - Track video plays'
          ]
        }
      }
    });

  } catch (error) {
    console.error('Error generating tracking code:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Failed to generate tracking code',
      details: error.message 
    }, { status: 500 });
  }
}
