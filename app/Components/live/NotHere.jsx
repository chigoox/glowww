'use client';

import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { siteBase } from '@/lib/siteMenu';

const SitePageLater = dynamic(() => import('./SitePage'));

// Somebody opened an address with nothing public at it. It may be a draft, and whoever is
// here may be its owner, so ask: only the server knows, and it only tells them.
export default function NotHere() {
  const { username, site, slug = [] } = useParams();
  const [base, setBase] = useState('');
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    const at = window.location.pathname;
    const home = siteBase(at);
    setBase(home);
    // People sign in at our address, never at a site's own.
    if (!home) return undefined;
    let left = false;
    (async () => {
      const { askServer } = await import('@/lib/authFetch');
      const found = await askServer('GET', `/api/public/site?${new URLSearchParams({ username, site, page: [].concat(slug).join('/') })}`);
      if (!left) setDraft({ ...found, base: home, at });
    })().catch(() => { /* Not theirs, or not there: the words below already say so. */ });
    return () => { left = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (draft) {
    const { page, ...rest } = draft;
    return (
      <>
        <title>{rest.site.name}</title>
        {!rest.site.isPublished && (
          <p role="status" className="sticky top-0 z-[1000] m-0 bg-black px-4 py-2 text-center font-sans text-sm text-white">
            This is a draft. Only you can see it until you publish it.
          </p>
        )}
        <SitePageLater {...rest} nodes={page.content} pageId={page.id} />
      </>
    );
  }

  return (
    <main className="site-canvas grid min-h-screen place-content-center justify-items-center gap-3 p-6 text-center">
      <title>Page not found</title>
      <h1 className="text-2xl font-semibold">There’s no page at this address</h1>
      <p className="max-w-prose">It may have moved, or the website isn’t published yet. Check the address for a typing mistake.</p>
      <a href={base || '/'} className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-black px-5 text-white">Go to the home page</a>
    </main>
  );
}
