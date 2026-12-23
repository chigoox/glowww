'use client';
import Link from 'next/link';
import { Button } from 'antd';
import { useAuth } from '@/contexts/AuthContext';
import BrandMark from './BrandMark';

// The top of every screen people can see without an account.
export default function PublicHeader({ children }) {
  const { user, loading } = useAuth();
  return (
    <header className="sticky top-0 z-10 border-0 border-b border-solid border-line bg-panel">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="rounded-lg"><BrandMark /></Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          {children}
          {!loading && <Button href={user ? '/dashboard' : '/Login'}>{user ? 'Dashboard' : 'Sign in'}</Button>}
        </nav>
      </div>
    </header>
  );
}
