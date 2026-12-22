'use client';

import React from 'react';
import { Button, ColorPicker, Segmented, Typography } from 'antd';
import { useEditorSettings } from '../utils/context/EditorSettingsContext';
import { useLook } from '../theme/BrandTheme';
import { chosenMode, cssVariables, pickedColors } from '../../../lib/appTheme';

const { Text, Title } = Typography;

const LOOKS = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'auto', label: 'Match my device' }
];

const COLORS = [
  ['--accent-color', 'colors.panels.accent', 'Buttons and highlights'],
  ['--panel-bg', 'colors.panels.background', 'Panels'],
  ['--border-color', 'colors.panels.border', 'Panel borders'],
  ['--canvas-bg', 'colors.canvas.background', 'Space around your site'],
  ['--text-primary', 'colors.interface.primary', 'Text'],
  ['--text-secondary', 'colors.interface.secondary', 'Quieter text']
];

export default function AppearanceSettings() {
  const { settings, updateSetting } = useEditorSettings();
  const { dark } = useLook();
  const shown = cssVariables({ dark, colors: settings.colors });
  const changed = Object.keys(pickedColors(settings.colors)).length > 0;

  return (
    <div className="flex flex-col gap-8 py-4">
      <section>
        <Title level={5} style={{ marginTop: 0 }}>Look</Title>
        <Segmented options={LOOKS} value={chosenMode(settings.theme)} onChange={(look) => updateSetting('theme.look', look)} />
        <Text type="secondary" className="mt-2 block">Changes the editor and dashboard. Your website keeps its own colours.</Text>
      </section>
      <section>
        <div className="mb-3 flex min-h-10 items-center justify-between gap-4">
          <Title level={5} style={{ margin: 0 }}>Colours</Title>
          {changed && <Button onClick={() => updateSetting('colors', {})}>Reset colours</Button>}
        </div>
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {COLORS.map(([name, path, label]) => (
            <li key={name} className="flex items-center justify-between gap-4">
              <span>{label}</span>
              <ColorPicker
                aria-label={label}
                value={shown[name]}
                onChangeComplete={(color) => updateSetting(path, color.toHexString())}
                disabledAlpha
                showText
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
