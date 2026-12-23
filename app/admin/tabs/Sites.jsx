'use client';
import { useState } from 'react';
import { Button, Modal, Select, Skeleton, Table, Tag, message } from 'antd';
import LoadError from '../../Components/ui/LoadError';
import useAnswer from '../../Hooks/useAnswer';
import { askServer } from '@/lib/authFetch';
import { shortDate } from '@/lib/format';
import { showing } from '@/lib/platformAdmin';
import { sitePath } from '@/lib/siteAddress';
import Download from '../Download';
import ListTools from '../../Components/ui/ListTools';

const FIELDS = ['name', 'username', 'userEmail', 'subdomain', 'customDomain'];

export default function Sites({ owner, onEveryone }) {
  const { answer, error, reload } = useAnswer('/api/admin/platform/sites');
  const [words, setWords] = useState('');
  const [status, setStatus] = useState('');

  const remove = (site) => Modal.confirm({
    title: `Delete ${site.name}?`,
    content: `This is ${site.username ? `${site.username}'s` : "someone else's"} site. Its pages are deleted for good and its address stops working. This can't be undone.`,
    okText: 'Delete site',
    okButtonProps: { danger: true },
    onOk: async () => {
      try {
        await askServer('DELETE', `/api/admin/platform/sites?${new URLSearchParams({ userId: site.userId, siteId: site.id })}`);
        message.success(`${site.name} is deleted`);
        await reload();
      } catch (failure) {
        message.error(failure.message);
      }
    }
  });

  if (error) return <LoadError onRetry={reload}>The sites could not be loaded.</LoadError>;
  if (!answer) return <Skeleton active paragraph={{ rows: 8 }} />;
  const sites = showing(answer.sites, { words, fields: FIELDS, only: { status, userId: owner?.uid } });

  return (
    <>
      <ListTools label="Search by name, owner or address" words={words} onWords={setWords}>
        <Select className="min-w-32" aria-label="Which sites" value={status} onChange={setStatus} options={[{ value: '', label: 'All sites' }, { value: 'published', label: 'Live' }, { value: 'draft', label: 'Drafts' }]} />
        <Download type="sites" />
        {owner && <Tag closable onClose={onEveryone} className="py-1!">Only {owner.name}'s sites</Tag>}
      </ListTools>
      <Table
        rowKey={(site) => `${site.userId}/${site.id}`}
        dataSource={sites}
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 25, showSizeChanger: false, hideOnSinglePage: true }}
        locale={{ emptyText: answer.sites.length ? 'No site matches that. Try fewer words.' : 'No one has made a site yet.' }}
        columns={[
          {
            title: 'Site',
            dataIndex: 'name',
            sorter: (a, b) => a.name.localeCompare(b.name),
            render: (name, site) => (
              <div className="max-w-72">
                <div className="truncate font-medium">{name}</div>
                <div className="truncate text-sm text-ink-faint">{site.customDomain || (site.username ? sitePath(site.username, site) : 'No address yet')}</div>
              </div>
            )
          },
          { title: 'Owner', dataIndex: 'username', render: (username, site) => <span className="block max-w-56 truncate">{username || site.userEmail || 'Unknown'}</span> },
          { title: 'State', dataIndex: 'status', render: (state) => (state === 'published' ? 'Live' : 'Draft') },
          { title: 'Made', dataIndex: 'createdAt', render: shortDate, sorter: (a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') },
          {
            title: <span className="sr-only">Actions</span>,
            key: 'actions',
            align: 'right',
            render: (_, site) => (
              <div className="flex justify-end gap-1">
                {site.status === 'published' && site.username && <Button type="text" href={sitePath(site.username, site)} target="_blank" rel="noopener" aria-label={`View ${site.name}`}>View</Button>}
                <Button type="text" danger onClick={() => remove(site)} aria-label={`Delete ${site.name}`}>Delete</Button>
              </div>
            )
          }
        ]}
      />
    </>
  );
}
