import "./globals.css";
import { brand } from "../lib/brand";

export const metadata = {
  title: brand.name,
  description: brand.tagline,
};

// Around our own screens and every website alike, so nothing heavy belongs here.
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
      <body className="antialiased">{children}</body>
    </html>
  );
}
