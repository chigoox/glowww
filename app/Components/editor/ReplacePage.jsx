'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Button, Input, Modal, Skeleton, Tabs, Upload, message } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import Gallery from '../templates/Gallery';
import { askServer } from '@/lib/authFetch';
import { pageFromFile } from '@/lib/pageFile';

const PageBuilder = dynamic(() => import('./PageBuilder'), { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 10 }} /> });

function FromFile({ onPick }) {
  const [pasted, setPasted] = useState('');
  const open = (contents, refusal) => {
    const page = pageFromFile(contents);
    if (page) onPick(page);
    else message.error(refusal);
  };
  const read = async (file) => {
    open(await file.text(), `${file.name} isn't a page. Choose a file you downloaded from the editor.`);
    return Upload.LIST_IGNORE;
  };
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Upload.Dragger accept=".json,.glow" showUploadList={false} beforeUpload={read}>
        <p className="m-0 text-3xl text-ink-faint"><InboxOutlined aria-hidden="true" /></p>
        <p className="mb-1 mt-3 text-base text-ink">Choose a page file, or drop it here</p>
        <p className="m-0 text-sm text-ink-soft">These are the files &ldquo;Download page&rdquo; saves, ending in .json or .glow.</p>
      </Upload.Dragger>
      <div className="flex flex-col items-start gap-3">
        <label htmlFor="pasted-page" className="text-ink">Or paste what is in one</label>
        <Input.TextArea id="pasted-page" rows={5} value={pasted} onChange={(event) => setPasted(event.target.value)} />
        <Button disabled={!pasted.trim()} onClick={() => open(pasted, "That isn't a page. Paste everything in the file, from the first character to the last.")}>Use pasted page</Button>
      </div>
    </div>
  );
}

// Starts the open page, or starts it again, from something else. `tab` is what to show
// first, or null while closed. `onPick` gets the new page as text.
export default function ReplacePage({ tab, blank, site, onClose, onPick, plan }) {
  const use = async (template) => {
    try {
      onPick((await askServer('POST', '/api/gallery', { templateId: template.id })).page);
    } catch (error) {
      console.error(error);
      message.error(error.message);
    }
  };
  return (
    <Modal title={blank ? 'Start this page' : 'Replace this page'} open={Boolean(tab)} onCancel={onClose} footer={null} width="min(1360px, 96vw)" style={{ top: 24 }} destroyOnHidden>
      {!blank && <p className="mb-0 mt-0 text-ink-soft">What you choose takes the place of everything on this page. Undo brings it back.</p>}
      <Tabs defaultActiveKey={tab} items={[
        { key: 'details', label: 'Your details', children: <PageBuilder siteId={site.id} siteName={site.name} plan={plan} onPick={onPick} /> },
        { key: 'templates', label: 'Templates', children: <Gallery signedIn onUse={use} /> },
        { key: 'file', label: 'From a file', children: <FromFile onPick={onPick} /> }
      ]} />
    </Modal>
  );
}
