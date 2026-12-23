'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { menuPages, siteBase } from '@/lib/siteMenu';

const HOME = menuPages([{ name: 'Home', isHome: true }]);
const PagesContext = createContext({ pages: HOME, siteName: '', base: '', at: '', openPage: undefined, isPreviewMode: true });

// The pages of the site being shown or edited, for its menu and links. `pages` as
// `menuPages` gives them. `openPage` is the key of the page open in the editor, where
// the address doesn't say which one it is.
export const PagesProvider = ({ pages, siteName = '', openPage, address, children }) => {
  // On a site's own address the server knows its pages by another path, so it says which one it is.
  const path = usePathname() || '';
  const at = address ?? path;
  // The scratch editor at /Editor has no site: it says which pages it has as they change.
  const [announced, setAnnounced] = useState(HOME);

  useEffect(() => {
    const heard = ({ detail }) => { if (Array.isArray(detail?.pages) && detail.pages.length) setAnnounced(menuPages(detail.pages)); };
    window.addEventListener('projectPagesUpdate', heard);
    return () => window.removeEventListener('projectPagesUpdate', heard);
  }, []);

  const value = useMemo(
    () => ({ pages: pages || announced, siteName, openPage, at, base: siteBase(at), isPreviewMode: at.startsWith('/Preview') }),
    [pages, announced, siteName, openPage, at]
  );
  return <PagesContext.Provider value={value}>{children}</PagesContext.Provider>;
};

export const usePages = () => useContext(PagesContext);

export default PagesContext;
