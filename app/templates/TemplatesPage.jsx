'use client';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { startAt } from '@/lib/galleryList';
import PublicHeader from '../Components/theme/PublicHeader';
import Gallery from '../Components/templates/Gallery';

export default function TemplatesPage() {
  const router = useRouter();
  const { user } = useAuth();

  return (
    <div className="min-h-dvh bg-page">
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="m-0 text-3xl font-semibold text-ink">Templates</h1>
        <p className="mb-8 mt-2 max-w-prose text-ink-soft">Pick a page you like. You get your own copy, ready to change.</p>
        <Gallery signedIn={Boolean(user)} onUse={({ id }) => router.push(startAt(id, Boolean(user)))} />
      </main>
    </div>
  );
}
