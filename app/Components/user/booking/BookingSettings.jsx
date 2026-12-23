'use client';

import { useEffect, useState } from 'react';
import { Button, ColorPicker, Input, Segmented, Switch } from 'antd';
import useAnswer from '@/app/Hooks/useAnswer';
import { booxAnswerAt, bookingPage } from '@/lib/booxAddress';
import EditorDialog, { Setting, SettingLine } from '../../editor/EditorDialog';

const TOGETHER = 500; // typing for this long is one step to undo
const counted = (count) => `${count} ${count === 1 ? 'service' : 'services'}`;

// Where the business is on Boox. What's typed only counts once Boox knows it.
function Business({ business, onFound }) {
  const [typed, setTyped] = useState(business && bookingPage(business));
  const [asked, setAsked] = useState(business);
  const { answer, error, loading } = useAnswer(asked ? booxAnswerAt(asked) : null);
  useEffect(() => {
    if (answer && answer.business !== business) onFound(answer.business);
  }, [answer, business, onFound]);
  const connect = () => setAsked(typed.trim());

  return (
    <Setting id="booking-business" label="Your Boox booking page">
      <div className="flex gap-2">
        <Input
          id="booking-business" value={typed} status={error ? 'error' : undefined} aria-describedby="booking-business-said" inputMode="url" autoCapitalize="none" autoCorrect="off"
          placeholder="Paste the link you share with customers" onChange={(event) => setTyped(event.target.value)} onPressEnter={connect}
        />
        <Button onClick={connect} loading={loading} disabled={!typed.trim()}>Connect</Button>
      </div>
      <span id="booking-business-said" aria-live="polite" className={`text-sm ${error ? 'text-bad' : 'text-ink-soft'}`}>
        {error?.message || (answer && `Connected to ${answer.shown.name}, with ${counted(answer.shown.services.length)}. Change them in Boox and this page follows within a minute.`)
          || 'Your services, prices and times come from there, so you only change them in one place.'}
      </span>
    </Setting>
  );
}

export default function BookingSettings({ settings, setProp, onClose }) {
  const set = (name, value) => setProp((props) => { props[name] = value; }, TOGETHER);
  const turn = (name, label, help) => (
    <SettingLine id={`booking-${name}`} label={label} help={help}>
      <Switch id={`booking-${name}`} checked={settings[name]} onChange={(on) => set(name, on)} />
    </SettingLine>
  );

  return (
    <EditorDialog title="Booking settings" onClose={onClose}>
      <Business business={settings.business} onFound={(name) => set('business', name)} />
      <div className="flex flex-col gap-1">
        {turn('showServices', 'Show services and prices', 'Off leaves only the button')}
        {settings.showServices && turn('showAbout', 'Show descriptions')}
        {settings.showServices && turn('showAddOns', 'Show add-ons')}
      </div>
      {settings.showServices && (
        <Setting id="booking-layout" label="Services as">
          <Segmented
            block aria-labelledby="booking-layout-label" value={settings.layout} options={[{ value: 'list', label: 'A price list' }, { value: 'tiles', label: 'Tiles' }]}
            onChange={(value) => set('layout', value)}
          />
        </Setting>
      )}
      <Setting id="booking-buttonText" label="Words on the button">
        <Input id="booking-buttonText" value={settings.buttonText} placeholder="Book now" onChange={(event) => set('buttonText', event.target.value)} />
      </Setting>
      <SettingLine id="booking-color" label="Button color">
        <ColorPicker value={settings.buttonColor} disabledAlpha showText onChange={(color) => set('buttonColor', color.toHexString())} />
      </SettingLine>
    </EditorDialog>
  );
}
