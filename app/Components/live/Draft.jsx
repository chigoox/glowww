'use client';

import dynamic from 'next/dynamic';

const SitePageLater = dynamic(() => import('./SitePage'));

// A page as its owner last left it, with a note that nobody else sees it like this.
export default function Draft(page) {
  return (
    <>
      <title>{`Draft: ${page.site.name}`}</title>
      <p role="status" className="sticky top-0 z-[1000] m-0 bg-black px-4 py-2 text-center font-sans text-sm text-white">
        {page.site.isPublished
          ? 'This is your draft. Visitors see your site as you last published it.'
          : 'This is a draft. Only you can see it until you publish it.'}
      </p>
      <SitePageLater {...page} />
    </>
  );
}
