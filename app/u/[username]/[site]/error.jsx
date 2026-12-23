'use client';

import { useEffect } from 'react';

export default function SiteTrouble({ error, reset }) {
  useEffect(() => { console.error('Could not show this page', error); }, [error]);
  return (
    <main className="site-canvas grid min-h-screen place-content-center justify-items-center gap-3 p-6 text-center">
      <title>This page didn’t open</title>
      <h1 className="text-2xl font-semibold">This page didn’t open</h1>
      <p className="max-w-prose">The website is having trouble. Wait a moment, then try again.</p>
      <button type="button" onClick={reset} className="mt-2 min-h-11 rounded-lg bg-black px-5 text-white">Try again</button>
    </main>
  );
}
