'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from 'antd';
import { useAuth } from '@/contexts/AuthContext';
import { startAt } from '@/lib/galleryList';
import BrandMark from '../Components/theme/BrandMark';
import Gallery from '../Components/templates/Gallery';

export default function TemplatesPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  return (
    <div className="min-h-dvh bg-page">
      <header className="sticky top-0 z-10 border-0 border-b border-solid border-line bg-panel">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/"><BrandMark /></Link>
          {!loading && <Button href={user ? '/dashboard' : '/Login'}>{user ? 'Dashboard' : 'Sign in'}</Button>}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="m-0 text-3xl font-semibold text-ink">Templates</h1>
        <p className="mb-8 mt-2 max-w-prose text-ink-soft">Pick a page you like. You get your own copy, ready to change.</p>
        <Gallery signedIn={Boolean(user)} onUse={({ id }) => router.push(startAt(id, Boolean(user)))} />
      </main>
    </div>
  );
}
