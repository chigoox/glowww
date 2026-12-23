'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Button, Input, Modal, Tabs, Upload, message } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import PlanPicker from '../billing/PlanPicker';
import Gallery from '../templates/Gallery';
import { askServer } from '@/lib/authFetch';
import { pageFromFile } from '@/lib/pageFile';

const AIPageGenerator = dynamic(() => import('./AIPageGenerator'), { ssr: false });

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

function WithAI({ plan, onPick }) {
  const [open, setOpen] = useState(false);
  const free = plan.id === 'free';
  return (
    <div className="flex max-w-xl flex-col items-start gap-4">
      <p className="m-0 text-base text-ink">Say what the page is for, and get a first version to change.</p>
      {free && <p className="m-0 text-ink-soft">This comes with the Pro and Business plans.</p>}
      <Button type="primary" onClick={() => setOpen(true)}>{free ? 'See plans' : 'Describe the page'}</Button>
      {free
        ? <PlanPicker open={open} onClose={() => setOpen(false)} currentPlan={plan} reason="Writing a page with AI comes with the Pro and Business plans." />
        : open && <AIPageGenerator visible onCancel={() => setOpen(false)} onGenerate={(page) => { setOpen(false); onPick(typeof page === 'string' ? page : JSON.stringify(page)); }} />}
    </div>
  );
}

// Starts the open page again from something else. `onPick` gets the new page as text.
export default function ReplacePage({ open, onClose, onPick, plan }) {
  const use = async (template) => {
    try {
      onPick((await askServer('POST', '/api/gallery', { templateId: template.id })).page);
    } catch (error) {
      console.error(error);
      message.error(error.message);
    }
  };
  return (
    <Modal title="Replace this page" open={open} onCancel={onClose} footer={null} width={1080} destroyOnHidden>
      <p className="mb-2 mt-0 text-ink-soft">What you choose takes the place of everything on this page. Undo brings it back.</p>
      <Tabs items={[
        { key: 'templates', label: 'Templates', children: <Gallery signedIn onUse={use} /> },
        { key: 'ai', label: 'Write with AI', children: <WithAI plan={plan} onPick={onPick} /> },
        { key: 'file', label: 'From a file', children: <FromFile onPick={onPick} /> }
      ]} />
    </Modal>
  );
}
