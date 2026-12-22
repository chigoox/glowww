import "./globals.css";
import { PagesProvider } from "./Components/utils/context/PagesContext";
import { AuthProvider } from "../contexts/AuthContext";
import { CartProvider } from "../contexts/CartContext";
import { EditorSettingsProvider } from "./Components/utils/context/EditorSettingsContext";
import TouchPolyfillInitializer from "./Components/utils/TouchPolyfillInitializer";
import { brand } from "../lib/brand";

export const metadata = {
  title: brand.name,
  description: brand.tagline,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID}`}></script>
            <script dangerouslySetInnerHTML={{ __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);} gtag('js', new Date());
              gtag('config', '${process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID}', { anonymize_ip: true });
            ` }} />
          </>
        )}
      </head>
      <body className="antialiased">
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
      </body>
    </html>
  );
}
