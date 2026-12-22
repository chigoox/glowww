'use client';
import { useState } from 'react';
import { Button, message } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { authFetch } from '@/lib/authFetch';

// Saves a list as a spreadsheet file. `type` is sites, users or emails.
export default function Download({ type }) {
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const response = await authFetch(`/api/admin/platform/export?type=${type}`);
      if (!response.ok) throw new Error(`The server answered ${response.status}`);
      const href = URL.createObjectURL(await response.blob());
      Object.assign(document.createElement('a'), { href, download: `${type}.csv` }).click();
      setTimeout(() => URL.revokeObjectURL(href), 10000);
    } catch (error) {
      console.error(error);
      message.error('The file could not be downloaded. Try again.');
    }
    setBusy(false);
  };
  return <Button icon={<DownloadOutlined />} loading={busy} onClick={save}>Download all</Button>;
}
