'use client';

import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { ConfigProvider, theme } from 'antd';
import './antdOnReact19';
import { useAuth } from '@/contexts/AuthContext';
import { useEditorSettings } from '../utils/context/EditorSettingsContext';
import { REMEMBERED_LOOK, antTheme, isDark, lookToShow, pickedColors } from '../../../lib/appTheme';

const Look = createContext({ dark: true, antd: undefined });
export const useLook = () => useContext(Look);

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function remember(mode) {
  try { localStorage.setItem(REMEMBERED_LOOK, mode); } catch { /* storage can be switched off */ }
}

function remembered() {
  try { return localStorage.getItem(REMEMBERED_LOOK); } catch { return null; }
}

// The ED5 look for the app's own screens. The two palettes themselves are
// written into the page by AppShell; this picks one and keeps antd in step.
export default function BrandTheme({ children }) {
  const { user } = useAuth();
  const { settings, loading } = useEditorSettings();
  const signedIn = Boolean(user) && !loading;
  const [dark, setDark] = useState(true);
  const { theme: choice, colors } = settings;

  useIsomorphicLayoutEffect(() => {
    const device = window.matchMedia('(prefers-color-scheme: dark)');
    const wanted = lookToShow({ theme: choice, remembered: remembered(), signedIn });
    if (signedIn) remember(wanted);
    const apply = () => setDark(isDark(wanted, device.matches));
    apply();
    device.addEventListener('change', apply);
    return () => device.removeEventListener('change', apply);
  }, [choice, signedIn]);

  useIsomorphicLayoutEffect(() => {
    const { classList } = document.documentElement;
    classList.toggle('dark-theme', dark);
    classList.toggle('light-theme', !dark);
  }, [dark]);

  // Leaving for a published site must not take the app's colours along.
  useEffect(() => () => document.documentElement.classList.remove('dark-theme', 'light-theme'), []);

  useIsomorphicLayoutEffect(() => {
    const { style } = document.documentElement;
    const own = Object.entries(pickedColors(colors));
    own.forEach(([name, value]) => style.setProperty(name, value));
    return () => own.forEach(([name]) => style.removeProperty(name));
  }, [colors]);

  const antd = useMemo(() => ({
    algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    ...antTheme(dark, colors)
  }), [dark, colors]);

  useEffect(() => {
    ConfigProvider.config({ holderRender: (node) => <ConfigProvider theme={antd}>{node}</ConfigProvider> });
    return () => ConfigProvider.config({ holderRender: undefined });
  }, [antd]);

  return (
    <Look.Provider value={useMemo(() => ({ dark, antd }), [dark, antd])}>
      <ConfigProvider theme={antd}>{children}</ConfigProvider>
    </Look.Provider>
  );
}
