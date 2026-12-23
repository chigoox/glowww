'use client';

import { useState } from 'react';
import { Button, Input } from 'antd';
import { CheckCircleFilled } from '@ant-design/icons';
import { useUploader as uploadTo } from '../../Hooks/useUploader';
import { askServer, authFetch } from '@/lib/authFetch';
import { booxAnswerAt } from '@/lib/booxAddress';
import { filledFrom } from '@/lib/pageDetails';
import { readyToSend } from '@/lib/photos';
import { Setting } from './EditorDialog';

const counted = (count) => `${count} ${count === 1 ? 'photo' : 'photos'}`;

// Keeps a copy of our own of one of the business's photos, and gives back its address.
async function copyOf(business, at) {
  const response = await authFetch(`/api/boox/photo?business=${encodeURIComponent(business)}&photo=${at}`);
  if (!response.ok) throw new Error(`Photo ${at + 1} on Boox answered ${response.status}`);
  const photo = await response.blob();
  return uploadTo(await readyToSend(new File([photo], `boox-${at + 1}`, { type: photo.type })), 'pages');
}

// Fills in the page builder's form with what a business already says on Boox.
export default function StartFromBoox({ details, change, siteName }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [photos, setPhotos] = useState('');

  const bringPhotos = async (business, count) => {
    setPhotos(`Adding ${counted(count)}`);
    // Fetched together, added in Boox's order: the first is the big one at the top.
    const copies = Array.from({ length: count }, (_, at) => copyOf(business, at).catch((problem) => { console.error(problem); return null; }));
    let lost = 0;
    for (const copy of copies) {
      const address = await copy;
      if (address) change((now) => ({ photos: [...now.photos, address] }));
      else lost += 1;
    }
    setPhotos(lost ? `${counted(lost)} didn’t come over. You can add ${lost === 1 ? 'it' : 'them'} under Photos.` : '');
  };

  const fill = async () => {
    if (!typed.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const found = await askServer('GET', booxAnswerAt(typed.trim()));
      change((now) => filledFrom(found, now, siteName));
      if (found.details.photos && !details.photos.length) bringPhotos(found.business, found.details.photos);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  };

  if (details.boox) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 font-medium text-ink"><CheckCircleFilled aria-hidden="true" className="text-good!" /><span className="truncate">Connected to {details.boox}</span></span>
          <Button size="large" onClick={() => { setTyped(details.boox); change({ boox: '' }); }}>Disconnect</Button>
        </div>
        <span className="text-sm text-ink-soft">Services, prices and booking come from Boox. Change them there and this page follows within a minute.</span>
        <span className="text-sm text-ink-soft" aria-live="polite">{photos}</span>
      </div>
    );
  }
  return (
    <Setting id="page-boox" label="Your Boox booking page">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="page-boox" size="large" value={typed} status={error ? 'error' : undefined} aria-describedby="page-boox-said" inputMode="url" autoCapitalize="none" autoCorrect="off"
          placeholder="Paste its link" onChange={(event) => setTyped(event.target.value)} onPressEnter={fill}
        />
        <Button size="large" onClick={fill} loading={busy}>Fill in my page</Button>
      </div>
      <span id="page-boox-said" aria-live="polite" className={`text-sm ${error ? 'text-bad' : 'text-ink-soft'}`}>{error || 'Anything you’ve typed yourself stays.'}</span>
    </Setting>
  );
}
