'use client';

import { useMemo } from 'react';
import { Editor, Frame } from '@craftjs/core';
import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider, useShop } from '@/contexts/CartContext';
import { livePageOf } from '@/lib/livePage';
import { mendPage } from '@/lib/mendPage';
import '../user/phone.css';
import SiteCanvas from '../theme/SiteCanvas';
import { blocks } from '../user/blocks';
import { LivePageProvider } from '../user/form/FormContext';
import { MultiSelectProvider } from '../utils/context/MultiSelectContext';
import { PagesProvider } from '../utils/context/PagesContext';

function Shop({ site }) {
  useShop(site);
  return null;
}

// A page with something on it that only the editor's own blocks can show, such as a shop.
// It is far heavier than PageView, so only the pages that need it get it.
export default function FullPage({ nodes, site, pages, pageId, at }) {
  const data = useMemo(() => JSON.stringify(mendPage(nodes, (name) => name in blocks)), [nodes]);
  return (
    <AuthProvider>
      <CartProvider>
        <Shop site={site} />
        <PagesProvider pages={pages} siteName={site.name} address={at}>
          <LivePageProvider value={livePageOf(site, pageId)}>
            <SiteCanvas className="min-h-screen">
              <Editor enabled={false} resolver={blocks}>
                <MultiSelectProvider><Frame data={data} /></MultiSelectProvider>
              </Editor>
            </SiteCanvas>
          </LivePageProvider>
        </PagesProvider>
      </CartProvider>
    </AuthProvider>
  );
}
