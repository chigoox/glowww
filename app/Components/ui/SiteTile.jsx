'use client';
import { useEffect, useState } from 'react';
import { Button, Dropdown, message } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import { clearThumbnailCache, getCachedOrGenerateThumbnail } from '@/lib/thumbnails';
import { sitePath } from '@/lib/siteAddress';

export default function SiteTile({ site, user, onEdit, onDelete, onPublish, onViewAnalytics, onSettings, onManageEmails }) {
  // undefined while the picture is being taken, null when there isn't one.
  const [picture, setPicture] = useState();
  const [round, setRound] = useState(0);
  const live = Boolean(site.isPublished);
  const path = sitePath(user.username, site);

  // Only a live site can be visited, so only a live site has a picture.
  useEffect(() => {
    let left = false;
    setPicture(live ? undefined : null);
    if (live) getCachedOrGenerateThumbnail(site, user.username).then((found) => { if (!left) setPicture(found || null); });
    return () => { left = true; };
  }, [site.id, site.updatedAt?.toMillis?.(), live, user.username, round]);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      message.success('Address copied');
    } catch {
      message.error('Your browser blocked copying. Open the site and copy its address instead.');
    }
  };

  const actions = {
    publish: () => onPublish(site),
    settings: () => onSettings(site),
    analytics: () => onViewAnalytics(site),
    emails: () => onManageEmails(site),
    copy: copyAddress,
    picture: () => { clearThumbnailCache(site.id); setRound(round + 1); },
    delete: () => onDelete(site)
  };
  const items = [
    { key: 'publish', label: live ? 'Unpublish' : 'Publish' },
    { key: 'settings', label: 'Settings' },
    { key: 'analytics', label: 'Analytics' },
    { key: 'emails', label: 'Emails' },
    ...(live ? [{ key: 'copy', label: 'Copy address' }, { key: 'picture', label: 'Take a new picture' }] : []),
    { type: 'divider' },
    { key: 'delete', label: 'Delete', danger: true }
  ];

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel">
      <div className="aspect-[1200/630] border-b border-line bg-sunken">
        {picture
          ? <img src={picture} alt="" className="h-full w-full object-cover object-top" />
          : <div className="flex h-full items-center justify-center px-4 text-center text-sm text-ink-faint">{!live ? 'Publish to see a picture here' : picture === undefined ? 'Taking a picture…' : 'No picture yet'}</div>}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          <h3 className="m-0 truncate text-base font-semibold text-ink">{site.name}</h3>
          <p className="m-0 truncate text-sm text-ink-faint">{path}</p>
        </div>
        <p className="m-0 flex items-center gap-2 text-sm text-ink-soft">
          <span className={`size-2 rounded-full ${live ? 'bg-good' : 'border border-ink-faint'}`} aria-hidden="true" />
          {live ? 'Live' : 'Draft'}
        </p>
        <div className="mt-auto flex items-center gap-2">
          <Button type="primary" onClick={() => onEdit(site)}>Edit</Button>
          {live && <Button href={path} target="_blank" rel="noopener">View site</Button>}
          <Dropdown trigger={['click']} placement="bottomRight" menu={{ items, onClick: ({ key }) => actions[key]() }}>
            <Button className="ml-auto" type="text" icon={<MoreOutlined />} aria-label={`More for ${site.name}`} />
          </Dropdown>
        </div>
      </div>
    </article>
  );
}
