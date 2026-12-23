'use client';

import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider } from '@/contexts/CartContext';
import { EditorSettingsProvider } from './utils/context/EditorSettingsContext';
import { PagesProvider } from './utils/context/PagesContext';
import TouchPolyfillInitializer from './utils/TouchPolyfillInitializer';

// What our own screens share: who is signed in, their settings and their cart. The pages
// visitors open are not inside this, so that nobody downloads it just to read a website.
export default function AppProviders({ children }) {
  return (
    <AuthProvider>
      <CartProvider>
        <EditorSettingsProvider>
          <PagesProvider>
            <TouchPolyfillInitializer />
            {children}
          </PagesProvider>
        </EditorSettingsProvider>
      </CartProvider>
    </AuthProvider>
  );
}
