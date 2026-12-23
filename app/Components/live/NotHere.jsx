'use client';

import Draft from './Draft';
import useDraft from './useDraft';

// Somebody opened an address with nothing public at it. It may be a page that isn't published
// yet, and whoever is here may be its owner, so look for a draft while saying there's nothing.
export default function NotHere() {
  const { base, draft } = useDraft();
  if (draft) return <Draft {...draft} />;
  return (
    <main className="site-canvas grid min-h-screen place-content-center justify-items-center gap-3 p-6 text-center">
      <title>Page not found</title>
      <h1 className="text-2xl font-semibold">There’s no page at this address</h1>
      <p className="max-w-prose">It may have moved, or the website isn’t published yet. Check the address for a typing mistake.</p>
      <a href={base || '/'} className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-black px-5 text-white">Go to the home page</a>
    </main>
  );
}
