'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Select, Skeleton, Tabs } from 'antd';
import { Drafts, Sent, Unsubscribed } from './emails/lists';
import useAnswer from '../../Hooks/useAnswer';

const Write = dynamic(() => import('./emails/Write'), { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 8 }} /> });

export default function Emails({ user, sites, siteId, onPickSite, onCreate }) {
  const [view, setView] = useState('sent');
  const [draft, setDraft] = useState(null);
  const quota = useAnswer(`/api/email/quota?userId=${encodeURIComponent(user.uid)}`);

  if (!sites.length) {
    return (
      <div className="mx-auto max-w-6xl rounded-xl border border-dashed border-line px-6 py-12 text-center">
        <p className="m-0 text-lg font-semibold text-ink">Emails belong to a site</p>
        <p className="mx-auto mb-0 mt-1 max-w-md text-ink-soft"><button type="button" className="cursor-pointer border-0 bg-transparent p-0 text-link underline" onClick={onCreate}>Create a site</button> and you can email your customers from it.</p>
      </div>
    );
  }

  const site = sites.find(({ id }) => id === siteId) || sites[0];
  const edit = (chosen) => { setDraft(chosen); setView('write'); };
  // A fresh form each time: after sending, saving, switching site or opening a draft.
  const done = (next) => { setDraft(null); setView(next); quota.reload(); };
  const pick = (id) => { setDraft(null); onPickSite(id); };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select className="min-w-52" aria-label="Site" value={site.id} onChange={pick} options={sites.map(({ id, name }) => ({ value: id, label: name }))} />
        {quota.answer && (
          <p className="m-0 text-ink-soft">{quota.answer.limit < 0 ? `${quota.answer.usage} sent today` : `${quota.answer.usage} of ${quota.answer.limit} emails sent today`}</p>
        )}
      </div>
      <Tabs
        activeKey={view}
        onChange={(next) => { setDraft(null); setView(next); }}
        destroyOnHidden
        items={[
          { key: 'sent', label: 'Sent', children: <Sent key={site.id} siteId={site.id} onWrite={() => edit(null)} /> },
          { key: 'drafts', label: 'Drafts', children: <Drafts key={site.id} siteId={site.id} onEdit={edit} onSent={quota.reload} /> },
          { key: 'unsubscribed', label: 'Unsubscribed', children: <Unsubscribed key={site.id} siteId={site.id} /> },
          { key: 'write', label: 'Write', children: <Write key={`${site.id} ${draft?.id}`} siteId={site.id} draft={draft} onDone={done} /> }
        ]}
      />
    </div>
  );
}
