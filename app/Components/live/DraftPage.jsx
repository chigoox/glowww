'use client';

import { signInPath } from '@/lib/returnPath';
import Draft from './Draft';
import useDraft from './useDraft';

const act = 'mt-2 inline-flex min-h-11 items-center rounded-lg bg-black px-5 text-white';
const bar = 'rounded bg-neutral-200';

// What an owner sees at /draft/{username}/{site}: their site with every change they've saved.
export default function DraftPage() {
  const { draft, missed } = useDraft();
  if (draft) return <Draft {...draft} />;
  if (!missed) {
    return (
      <main role="status" className="site-canvas min-h-screen p-6">
        <span className="sr-only">Opening your draft</span>
        <div aria-hidden="true" className="mx-auto grid max-w-3xl animate-pulse gap-4 pt-16 motion-reduce:animate-none">
          <div className={`${bar} h-10 w-2/3`} /><div className={`${bar} h-4`} /><div className={`${bar} h-4 w-5/6`} /><div className={`${bar} h-64`} />
        </div>
      </main>
    );
  }
  const refused = missed.code === 'NOT_FOUND';
  return (
    <main className="site-canvas grid min-h-screen place-content-center justify-items-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">{refused ? 'You can’t see this draft' : 'Your draft couldn’t be opened'}</h1>
      <p className="max-w-prose">
        {refused
          ? 'Drafts are only shown to the person whose site it is. Sign in with the account the site belongs to, or check the address for a typing mistake.'
          : 'Check your connection and try again.'}
      </p>
      {refused
        ? <a href={signInPath(window.location)} className={act}>Sign in</a>
        : <button type="button" onClick={() => window.location.reload()} className={act}>Try again</button>}
    </main>
  );
}
