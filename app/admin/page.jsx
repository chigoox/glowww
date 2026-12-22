'use client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, Skeleton } from 'antd';
import { useAuth } from '@/contexts/AuthContext';
import { signOut } from '@/lib/auth';
import { ADMIN_TABS, adminTab } from '@/lib/platformAdmin';
import LoadError from '../Components/ui/LoadError';
import useAnswer from '../Hooks/useAnswer';
import Frame from '../dashboard/Frame';
import noteTab from '../dashboard/noteTab';

const later = (load) => dynamic(load, { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 8 }} /> });
const Overview = later(() => import('./tabs/Overview'));
const Sites = later(() => import('./tabs/Sites'));
const People = later(() => import('./tabs/People'));
const TemplateReview = later(() => import('../Components/admin/TemplateReview'));
const Emails = later(() => import('./tabs/Emails'));
const Services = later(() => import('./tabs/Services'));

function NotAnAdmin({ email, onSwitch }) {
  return (
    <main className="flex min-h-dvh flex-col items-start justify-center gap-4 px-6 sm:mx-auto sm:max-w-lg">
      <h1 className="m-0 text-2xl font-semibold text-ink">This page is for platform admins</h1>
      <p className="m-0 text-ink-soft">You're signed in as {email}, which isn't an admin account. If it should be, ask another admin to change your plan to Admin.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="primary" href="/dashboard">Go to your dashboard</Button>
        <Button onClick={onSwitch}>Use another account</Button>
      </div>
    </main>
  );
}

export default function PlatformAdmin() {
  const router = useRouter();
  const { user, userData, loading } = useAuth();
  const [tab, setTab] = useState(null);
  const [owner, setOwner] = useState(null); // whose sites to show, or everyone's
  // An admin right can also sit on the login alone, which only the server can see.
  const check = useAnswer(user && !user.isAdmin ? '/api/admin/platform/health' : null);

  useEffect(() => setTab(adminTab(window.location.search)), []);
  useEffect(() => {
    if (!loading && !user) router.replace(`/Login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [loading, user, router]);

  const leave = async (to) => { await signOut(); router.push(to); };

  if (check.error?.code === 'FORBIDDEN_ADMIN') return <NotAnAdmin email={user.email} onSwitch={() => leave('/Login?redirect=%2Fadmin')} />;
  if (check.error) return <div className="p-8"><LoadError onRetry={check.reload}>We could not check whether you're an admin.</LoadError></div>;
  if (loading || !user || !tab || check.loading) return <div className="p-8"><Skeleton active paragraph={{ rows: 10 }} /></div>;

  const open = (next, whose = null) => { setOwner(whose); setTab(next); noteTab(next); window.scrollTo(0, 0); };
  const screens = {
    overview: () => <Overview onOpen={open} />,
    sites: () => <Sites owner={owner} onEveryone={() => setOwner(null)} />,
    people: () => <People me={user.uid} onSeeSites={(person) => open('sites', person)} />,
    templates: () => <TemplateReview />,
    emails: () => <Emails />,
    services: () => <Services />
  };

  return (
    <Frame
      name="Platform admin"
      tabs={ADMIN_TABS}
      tab={tab}
      onOpen={open}
      elsewhere={{ label: 'Your dashboard', href: '/dashboard' }}
      person={{ name: userData?.displayName || userData?.fullName || userData?.username, email: user.email, photo: userData?.photoURL || user.photoURL }}
      role="Platform admin"
      onSignOut={() => leave('/')}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-6">{screens[tab]()}</div>
    </Frame>
  );
}
