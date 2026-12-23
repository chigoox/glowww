'use client';
import { useState } from 'react';
import { Button, Modal, Radio, Select, Skeleton, Table, message } from 'antd';
import LoadError from '../../Components/ui/LoadError';
import useAnswer from '../../Hooks/useAnswer';
import { askServer } from '@/lib/authFetch';
import { shortDate } from '@/lib/format';
import { showing } from '@/lib/platformAdmin';
import Download from '../Download';
import ListTools from '../../Components/ui/ListTools';

const PLANS = { free: 'Free', pro: 'Pro', business: 'Business', admin: 'Admin' };
const FIELDS = ['displayName', 'username', 'email'];
const nameOf = (person) => person.displayName || person.username || person.email || 'Someone';

function ChangePlan({ person, onClose, onDone }) {
  const [plan, setPlan] = useState(person.tier);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await askServer('POST', '/api/admin/platform/users/update-tier', { userId: person.uid, newTier: plan });
      message.success(`${nameOf(person)} is on the ${PLANS[plan]} plan`);
      onDone();
    } catch (error) {
      message.error(error.message);
      setBusy(false);
    }
  };
  return (
    <Modal open title={`Change plan for ${nameOf(person)}`} okText="Change plan" okButtonProps={{ disabled: plan === person.tier, danger: plan === 'admin' }} confirmLoading={busy} onOk={save} onCancel={onClose}>
      <Radio.Group className="flex! flex-col gap-3 py-2" value={plan} onChange={(event) => setPlan(event.target.value)} options={Object.entries(PLANS).map(([value, label]) => ({ value, label }))} />
      <p className="mb-0 mt-3 text-ink-soft">
        {plan === 'admin' && person.tier !== 'admin' ? 'An admin can see every account, delete any site and change anyone\'s plan.'
          : person.tier === 'admin' && plan !== 'admin' ? 'They can keep admin access for up to an hour, until their sign-in refreshes.'
            : "This changes what they can use, not what they pay. If they have a paid subscription, change that in Stripe too."}
      </p>
    </Modal>
  );
}

export default function People({ me, onSeeSites }) {
  const { answer, error, reload } = useAnswer('/api/admin/platform/users');
  const [words, setWords] = useState('');
  const [plan, setPlan] = useState('');
  const [changing, setChanging] = useState(null);

  if (error) return <LoadError onRetry={reload}>The accounts could not be loaded.</LoadError>;
  if (!answer) return <Skeleton active paragraph={{ rows: 8 }} />;

  return (
    <>
      <ListTools label="Search by name or email" words={words} onWords={setWords}>
        <Select className="min-w-32" aria-label="Which plan" value={plan} onChange={setPlan} options={[{ value: '', label: 'All plans' }, ...Object.entries(PLANS).map(([value, label]) => ({ value, label }))]} />
        <Download type="users" />
      </ListTools>
      <Table
        rowKey="uid"
        dataSource={showing(answer.users, { words, fields: FIELDS, only: { tier: plan } })}
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 25, showSizeChanger: false, hideOnSinglePage: true }}
        locale={{ emptyText: 'Nobody matches that. Try fewer words, or all plans.' }}
        columns={[
          {
            title: 'Person',
            key: 'name',
            sorter: (a, b) => nameOf(a).localeCompare(nameOf(b)),
            render: (_, person) => (
              <div className="max-w-72">
                <div className="truncate font-medium">{nameOf(person)}{person.uid === me && <span className="font-normal text-ink-faint"> (you)</span>}</div>
                <div className="truncate text-sm text-ink-faint">{person.email}</div>
              </div>
            )
          },
          { title: 'Plan', dataIndex: 'tier', render: (tier) => PLANS[tier] || tier },
          { title: 'Sites', dataIndex: 'siteCount', align: 'right', sorter: (a, b) => a.siteCount - b.siteCount },
          { title: 'Joined', dataIndex: 'createdAt', render: shortDate, sorter: (a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') },
          {
            title: <span className="sr-only">Actions</span>,
            key: 'actions',
            align: 'right',
            render: (_, person) => (
              <div className="flex justify-end gap-1">
                {person.siteCount > 0 && <Button type="text" onClick={() => onSeeSites({ uid: person.uid, name: nameOf(person) })} aria-label={`See ${nameOf(person)}'s sites`}>See sites</Button>}
                {person.uid !== me && <Button type="text" onClick={() => setChanging(person)} aria-label={`Change plan for ${nameOf(person)}`}>Change plan</Button>}
              </div>
            )
          }
        ]}
      />
      {changing && <ChangePlan person={changing} onClose={() => setChanging(null)} onDone={() => { setChanging(null); reload(); }} />}
    </>
  );
}
