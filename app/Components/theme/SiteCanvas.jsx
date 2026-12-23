'use client';

import React from 'react';
import { ConfigProvider } from 'antd';
import './antdOnReact19';
import '@/app/fonts/fonts.css';

const neutral = { inherit: false };

// A website somebody built. It looks the same in the editor and to visitors,
// whatever colours the app around it is using.
export default function SiteCanvas({ children, className = '' }) {
  return (
    <ConfigProvider theme={neutral}>
      <div className={`site-canvas ${className}`}>{children}</div>
    </ConfigProvider>
  );
}
