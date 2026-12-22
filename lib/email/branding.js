// Names, colours and links for emails: the platform's or a site's.
import { db } from '../firebaseAdmin'; // Firestore admin instance

function buildSiteBrandingFromDoc(site, siteId, userEmail) {
  const {
    name,
    siteName,
    displayName,
    logo,
    logoUrl,
    primaryColor,
    themeColor,
    supportEmail,
    businessAddress,
    domain,
    customDomain,
    slug,
  } = site;

  // Attempt to derive a primary URL; fallback to platform base with path
  const baseUrl = process.env.PLATFORM_BASE_URL || 'https://example.com';
  const domainHost = customDomain || domain;
  let siteUrl = baseUrl;
  if (domainHost) {
    const protocol = domainHost.startsWith('http') ? '' : 'https://';
    siteUrl = protocol + domainHost;
  } else if (slug) {
    siteUrl = baseUrl.replace(/\/$/, '') + '/u/' + slug;
  }

  return {
    scope: 'site',
    siteId,
    brandName: siteName || displayName || name || 'Your Site',
    logoUrl: logoUrl || logo || process.env.PLATFORM_LOGO_URL || '',
    primaryColor: primaryColor || themeColor || '#111111',
    // Customers' questions go to the business, not to us.
    supportEmail: supportEmail || userEmail || '',
    siteUrl,
    legalAddress: businessAddress || null,
    poweredBy: 'Glowww',
  };
}

export function getPlatformBranding() {
  return {
    scope: 'platform',
    brandName: process.env.PLATFORM_BRAND_NAME || 'Glowww',
    logoUrl: process.env.PLATFORM_LOGO_URL || '',
    primaryColor: process.env.PLATFORM_PRIMARY_COLOR || '#111111',
    supportEmail: process.env.PLATFORM_SUPPORT_EMAIL || '',
    siteUrl: process.env.PLATFORM_BASE_URL || 'https://example.com',
    legalAddress: process.env.PLATFORM_LEGAL_ADDRESS || null,
    poweredBy: 'Glowww',
  };
}

/**
 * How an email should look: like the business when it is for a site, like the
 * platform otherwise. Null when that person has no such site.
 */
export async function resolveBranding({ siteId, userId, userEmail } = {}) {
  if (!siteId) return getPlatformBranding();
  const snap = await db.collection('users').doc(userId).collection('sites').doc(siteId).get();
  return snap.exists ? buildSiteBrandingFromDoc(snap.data(), siteId, userEmail) : null;
}
