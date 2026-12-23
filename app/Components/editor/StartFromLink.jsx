'use client';

import { useState } from 'react';
import { Button, Input } from 'antd';
import { CheckCircleFilled } from '@ant-design/icons';
import { useUploader as uploadTo } from '../../Hooks/useUploader';
import { askServer, authFetch } from '@/lib/authFetch';
import { readyToSend } from '@/lib/photos';
import { lookUp } from '@/lib/startFrom';
import { Setting } from './EditorDialog';

const counted = (count) => `${count} ${count === 1 ? 'photo' : 'photos'}`;

// Keeps a copy of our own of a photo kept on VoidCard or Boox, and gives back its address.
async function copyOf(from, at) {
  const response = await authFetch(from);
  if (!response.ok) throw new Error(`${from} answered ${response.status}`);
  const photo = await response.blob();
  return uploadTo(await readyToSend(new File([photo], `photo-${at + 1}`, { type: photo.type })), 'pages');
}

// Fills in the page builder's form with what somebody's VoidCard or Boox page already says.
export default function StartFromLink({ details, change, siteName }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [filled, setFilled] = useState('');
  const [photos, setPhotos] = useState('');

  const bringPhotos = async (addresses) => {
    setPhotos(`Adding ${counted(addresses.length)}`);
    // Fetched together, added in their own order: the first is the big one at the top.
    const copies = addresses.map((from, at) => copyOf(from, at).catch((problem) => { console.error(problem); return null; }));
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
    setFilled('');
    try {
      const { card, trouble, changes, photos: theirs } = await lookUp(typed, askServer);
      change((now) => changes(now, siteName));
      if (card) setTyped('');
      if (trouble) setError(`Filled in from your VoidCard, but not your bookings. ${trouble}`);
      else if (card) setFilled('Filled in from your VoidCard. Do you take bookings on Boox? Paste that link too.');
      if (theirs.length && !details.photos.length) bringPhotos(theirs);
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
    <Setting id="page-start" label="Link to your VoidCard or Boox page">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="page-start" size="large" value={typed} status={error ? 'error' : undefined} aria-describedby="page-start-said" inputMode="url" autoCapitalize="none" autoCorrect="off"
          placeholder="Paste a link" onChange={(event) => setTyped(event.target.value)} onPressEnter={fill}
        />
        <Button size="large" onClick={fill} loading={busy}>Fill in my page</Button>
      </div>
      <span id="page-start-said" aria-live="polite" className={`text-sm ${error ? 'text-bad' : 'text-ink-soft'}`}>{error || filled || 'Anything you’ve typed yourself stays.'}</span>
      {photos && <span className="text-sm text-ink-soft" aria-live="polite">{photos}</span>}
    </Setting>
  );
}
