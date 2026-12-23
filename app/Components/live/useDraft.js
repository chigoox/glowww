'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { siteBase } from '@/lib/siteMenu';

// The draft at this address, for the person it belongs to. Only the server knows who that is,
// and it tells everybody else there is nothing here. `missed` is why there's none to show.
export default function useDraft() {
  const { username, site, slug = [] } = useParams();
  const [found, setFound] = useState({ base: '' });

  useEffect(() => {
    const at = window.location.pathname;
    const base = siteBase(at);
    setFound({ base });
    // People sign in at our address, never at a site's own.
    if (!base) return undefined;
    let left = false;
    (async () => {
      const { askServer } = await import('@/lib/authFetch');
      const { page, ...rest } = await askServer('GET', `/api/public/site?${new URLSearchParams({ username, site, page: [].concat(slug).join('/'), draft: '1' })}`);
      return { draft: { ...rest, nodes: page.content, pageId: page.id, base, at } };
    })().catch((missed) => ({ missed })).then((answer) => { if (!left) setFound({ base, ...answer }); });
    return () => { left = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return found;
}
