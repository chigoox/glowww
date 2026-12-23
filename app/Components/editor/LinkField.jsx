'use client';

import React from 'react';
import { AutoComplete, Input } from 'antd';
import { whereItGoes } from '@/lib/siteMenu';
import { usePages } from '../utils/context/PagesContext';
import { Setting } from './EditorDialog';

// Where a link leads: one of the site's pages, picked by name, or anything typed.
export default function LinkField({ id, label, value = '', onChange, empty }) {
  const { pages } = usePages();
  const { goes, problem } = whereItGoes(value, pages);
  const typed = value.trim().toLowerCase();
  return (
    <Setting id={id} label={label} help={problem || goes || empty || 'Pick a page, or type a web address, email or phone number'}>
      <AutoComplete
        id={id} value={value} onChange={(link) => onChange(link || '')} status={problem ? 'error' : undefined}
        options={pages.map((page) => ({ value: page.path, label: page.name }))}
        // With a page already picked, opening the list shows every page to change to.
        filterOption={(_, option) => !typed || pages.some((page) => page.path === value) || option.label.toLowerCase().includes(typed.replace(/^\//, ''))}
      >
        <Input placeholder="Pick a page or type an address" allowClear />
      </AutoComplete>
    </Setting>
  );
}
