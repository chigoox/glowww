'use client';

import React from 'react';
import { Button, ConfigProvider, Modal } from 'antd';
import { useLook } from '../theme/BrandTheme';

// Settings opened from a block on the page. The page has its owner's look; this keeps the app's.
export default function EditorDialog({ title, note, width = 480, onClose, children }) {
  const { antd } = useLook();
  return (
    <ConfigProvider theme={{ inherit: false, ...antd }}>
      <Modal open centered title={title} width={width} onCancel={onClose} footer={<Button type="primary" onClick={onClose}>Done</Button>} styles={{ body: { maxHeight: '65vh', overflowY: 'auto', margin: '0 -8px', padding: '0 8px' } }}>
        {note && <p className="mt-0 mb-3 text-ink-soft">{note}</p>}
        <div className="flex flex-col gap-5 pt-2">{children}</div>
      </Modal>
    </ConfigProvider>
  );
}

export function Setting({ label, id, help, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} id={`${id}-label`} className="font-medium text-ink">{label}</label>
      {children}
      {help && <span className="text-sm text-ink-soft">{help}</span>}
    </div>
  );
}

// A label with its switch or color at the other end of the line.
export function SettingLine({ label, id, help, children }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <span>
        <label htmlFor={id} id={`${id}-label`} className="font-medium text-ink">{label}</label>
        {help && <span className="block text-sm text-ink-soft">{help}</span>}
      </span>
      {children}
    </div>
  );
}
