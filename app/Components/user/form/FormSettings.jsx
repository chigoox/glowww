'use client';

import React from 'react';
import { ColorPicker, Input, Segmented } from 'antd';
import EditorDialog, { Setting, SettingLine } from '../../editor/EditorDialog';
import LinkField from '../../editor/LinkField';

const TOGETHER = 500; // typing for this long is one step to undo

export default function FormSettings({ settings, setProp, onClose }) {
  const set = (name, value) => setProp((props) => { props[name] = value; }, TOGETHER);
  const words = (name) => ({ id: `form-${name}`, value: settings[name], onChange: (event) => set(name, event.target.value) });

  return (
    <EditorDialog title="Form settings" note="What people send arrives in your dashboard under Messages, and by email." onClose={onClose}>
      <Setting id="form-formTitle" label="Heading"><Input {...words('formTitle')} /></Setting>
      <Setting id="form-formDescription" label="Text under the heading"><Input.TextArea {...words('formDescription')} autoSize={{ minRows: 2, maxRows: 5 }} /></Setting>
      <Setting id="form-submitButtonText" label="Words on the button"><Input {...words('submitButtonText')} placeholder="Send" /></Setting>

      <Setting id="form-after" label="After it is sent">
        <Segmented
          block aria-labelledby="form-after-label" value={settings.redirectAfterSubmit ? 'page' : 'message'}
          options={[{ value: 'message', label: 'Show a message' }, { value: 'page', label: 'Open a page' }]}
          onChange={(value) => set('redirectAfterSubmit', value === 'page')}
        />
      </Setting>
      {settings.redirectAfterSubmit ? (
        <LinkField id="form-redirectUrl" label="Page to open" value={settings.redirectUrl} onChange={(link) => set('redirectUrl', link)} empty="Until you pick one, people see your message instead" />
      ) : (
        <Setting id="form-successMessage" label="Message to show"><Input.TextArea {...words('successMessage')} autoSize={{ minRows: 2, maxRows: 5 }} placeholder="Your message was sent." /></Setting>
      )}

      <SettingLine id="form-color" label="Button color">
        <ColorPicker value={settings.submitButtonColor} disabledAlpha showText onChange={(color) => set('submitButtonColor', color.toHexString())} />
      </SettingLine>
      <Setting id="form-size" label="Button size">
        <Segmented
          block aria-labelledby="form-size-label" value={settings.submitButtonSize}
          options={[{ value: 'small', label: 'Small' }, { value: 'middle', label: 'Medium' }, { value: 'large', label: 'Large' }]}
          onChange={(value) => set('submitButtonSize', value)}
        />
      </Setting>
      <Setting id="form-width" label="Button width">
        <Segmented
          block aria-labelledby="form-width-label" value={settings.submitButtonWidth === '100%' ? '100%' : 'auto'}
          options={[{ value: '100%', label: 'As wide as the form' }, { value: 'auto', label: 'As wide as its words' }]}
          onChange={(value) => set('submitButtonWidth', value)}
        />
      </Setting>
    </EditorDialog>
  );
}
