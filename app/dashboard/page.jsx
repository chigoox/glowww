'use client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Skeleton, message } from 'antd';
import { useAuth } from '../../contexts/AuthContext';
import { signOut } from '@/lib/auth';
import { arrivalNotice, openingTab, planFor } from '@/lib/dashboard';
import { getUserSites, updateSite } from '@/lib/sites';
import { deleteSite } from '@/lib/siteRequests';
import LoadError from '../Components/ui/LoadError';
import Frame from './Frame';
import AccountPanel from './AccountPanel';
import CreateSite from './CreateSite';
import PlanPicker from '../Components/billing/PlanPicker';
import Overview from './tabs/Overview';
import Sites from './tabs/Sites';

const later = (load) => dynamic(load, { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 8 }} className="mx-auto max-w-6xl" /> });
const Templates = later(() => import('./tabs/Templates'));
const Analytics = later(() => import('./tabs/Analytics'));
const Emails = later(() => import('./tabs/Emails'));
const Payments = later(() => import('./tabs/Payments'));
const Shop = later(() => import('./tabs/Shop'));
const SiteSettingsModal = dynamic(() => import('../Components/ui/SiteSettingsModal'), { ssr: false });

// Puts the tab in the address, so a refresh or a shared link opens the same one.
const noteTab = (tab) => {
  const address = new URL(window.location.href);
  address.search = '';
  if (tab !== 'overview') address.searchParams.set('tab', tab);
  window.history.replaceState(window.history.state, '', address);
};

export default function Dashboard() {
  const router = useRouter();
  const { user, userData, loading } = useAuth();
  const [tab, setTab] = useState(null);
  const [sites, setSites] = useState(null);
  const [failed, setFailed] = useState(false);
  const [siteId, setSiteId] = useState(null); // the site Analytics and Emails are about
  const [panel, setPanel] = useState(null); // 'account' | 'create' | 'plans'
  const [planReason, setPlanReason] = useState(null);
  const [settingsFor, setSettingsFor] = useState(null);

  useEffect(() => {
    const { search } = window.location;
    const opening = openingTab(search);
    const notice = arrivalNotice(search);
    setTab(opening);
    if (!notice) return;
    message[notice.type](notice.text, 6);
    noteTab(opening);
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace(`/Login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [loading, user, router]);

  const uid = user?.uid;
  const loadSites = useCallback(async () => {
    try {
      setSites(await getUserSites(uid));
      setFailed(false);
    } catch (error) {
      console.error('Could not load the sites', error);
      setFailed(true);
    }
  }, [uid]);
  useEffect(() => { if (uid) loadSites(); }, [uid, loadSites]);

  if (loading || !user || !tab) return <div className="p-8"><Skeleton active paragraph={{ rows: 10 }} /></div>;

  const plan = planFor(userData);
  const atLimit = plan.maxSites !== -1 && (sites?.length || 0) >= plan.maxSites;
  const person = { uid, email: user.email, username: userData?.username };
  const name = userData?.displayName || userData?.fullName || userData?.username;

  const open = (next) => { setTab(next); noteTab(next); window.scrollTo(0, 0); };
  const seePlans = (reason = null) => { setPlanReason(reason); setPanel('plans'); };
  const full = () => seePlans(`Your ${plan.name} plan has room for ${plan.maxSites} ${plan.maxSites === 1 ? 'site' : 'sites'}. Choose a bigger plan to add another.`);
  const onCreate = () => (atLimit ? full() : setPanel('create'));
  const edit = ({ id }) => router.push(`/Editor/site?site=${id}`);
  const about = (next) => ({ id }) => { setSiteId(id); open(next); };

  const publish = async (site) => {
    const isPublished = !site.isPublished;
    try {
      await updateSite(uid, site.id, { isPublished, publishedAt: isPublished ? new Date() : null });
      message.success(isPublished ? `${site.name} is live` : `${site.name} is a draft again`);
      await loadSites();
    } catch (error) {
      console.error(error);
      message.error(isPublished ? 'Your site could not be published. Try again.' : 'Your site could not be unpublished. Try again.');
    }
  };
  const remove = (site) => Modal.confirm({
    title: `Delete ${site.name}?`,
    content: 'Its pages are deleted for good and its address stops working. This cannot be undone.',
    okText: 'Delete site',
    okButtonProps: { danger: true },
    onOk: async () => {
      try {
        await deleteSite(site.id);
        message.success(`${site.name} is deleted`);
        await loadSites();
      } catch (error) {
        console.error(error);
        message.error(error.message);
      }
    }
  });
  const actions = { onEdit: edit, onPublish: publish, onDelete: remove, onSettings: setSettingsFor, onViewAnalytics: about('analytics'), onManageEmails: about('emails') };

  const picking = { siteId, onPickSite: setSiteId };
  const needsSites = ['overview', 'sites', 'analytics', 'emails'].includes(tab);
  const screens = {
    overview: () => <Overview name={name} user={person} sites={sites} planName={plan.name} maxSites={plan.maxSites} onCreate={onCreate} onOpen={open} actions={actions} />,
    sites: () => <Sites sites={sites} user={person} plan={plan} atLimit={atLimit} onCreate={onCreate} onSeePlans={full} actions={actions} />,
    templates: () => <Templates user={user} userData={userData} isAdmin={plan.id === 'admin'} />,
    analytics: () => <Analytics user={person} sites={sites} {...picking} />,
    emails: () => <Emails user={person} sites={sites} onCreate={onCreate} {...picking} />,
    payments: () => <Payments user={person} />,
    ecommerce: () => <Shop owner={{ ...userData, uid }} />
  };

  return (
    <Frame
      tab={tab}
      onOpen={open}
      person={{ name, email: user.email, photo: userData?.photoURL || user.photoURL }}
      planName={plan.name}
      onAccount={() => setPanel('account')}
      onSignOut={async () => { await signOut(); router.push('/'); }}
    >
      {!needsSites || sites ? screens[tab]()
        : failed ? <LoadError onRetry={loadSites}>Your sites could not be loaded.</LoadError>
          : <Skeleton active paragraph={{ rows: 8 }} className="mx-auto max-w-6xl" />}

      <AccountPanel open={panel === 'account'} onClose={() => setPanel(null)} user={user} userData={userData} plan={plan} siteCount={sites?.length || 0} onChangePlan={() => seePlans()} />
      <CreateSite open={panel === 'create'} onClose={() => setPanel(null)} onCreated={edit} onLimit={full} />
      <PlanPicker open={panel === 'plans'} onClose={() => setPanel(null)} currentPlan={plan} reason={planReason} />
      {settingsFor && <SiteSettingsModal site={settingsFor} visible user={user} onClose={() => setSettingsFor(null)} onSiteUpdated={loadSites} />}
    </Frame>
  );
}
