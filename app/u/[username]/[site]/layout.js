import { buildSiteMetadata, fetchSiteByUsernameAndParam, jsonForScript } from '../../../../lib/seo';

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
      {children}
      {typeof seoStructuredData === 'string' && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(seoStructuredData) }} />
      )}
    </>
  );
}
