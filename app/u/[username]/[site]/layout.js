import SiteCanvas from '../../../Components/theme/SiteCanvas';
import { buildSiteMetadata, fetchSiteByUsernameAndParam, jsonForScript } from '../../../../lib/seo';

export const revalidate = 300; // seconds

export async function generateMetadata({ params }) {
  const { username, site } = await params;
  return buildSiteMetadata(await fetchSiteByUsernameAndParam(username, site));
}

export default async function SiteLayout({ children, params }) {
  const { username, site } = await params;
  const { seoStructuredData } = await fetchSiteByUsernameAndParam(username, site).catch((error) => {
    console.error('Could not load a site\'s structured data', error);
  }) || {};

  return (
    <>
      <SiteCanvas className="min-h-screen">{children}</SiteCanvas>
      {typeof seoStructuredData === 'string' && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(seoStructuredData) }} />
      )}
    </>
  );
}
