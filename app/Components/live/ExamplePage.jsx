import { useMemo } from 'react';
import '@/app/fonts/fonts.css';
import { exampleFor } from '@/lib/examplePages';
import { buildPage } from '@/lib/pageBuilder';
import { phoneReady } from '@/lib/phoneLayout';
import { menuPages } from '@/lib/siteMenu';
import PageView from './PageView';

const PAGES = menuPages([{ name: 'Home', isHome: true }]);

// A real page made from what somebody has told us so far, with example details for
// the rest. Shown at full width and only to look at.
export default function ExamplePage({ details: { name = '', trade, look, color }, className = '' }) {
  const [nodes, siteName] = useMemo(() => {
    const example = exampleFor(trade);
    const called = name.trim() || example.name;
    return [phoneReady(buildPage({ ...example, name: called, look, color })), called];
  }, [name, trade, look, color]);
  return (
    <div aria-hidden="true" inert className={`site-canvas ${className}`}>
      <PageView nodes={nodes} site={{ pages: PAGES, siteName, base: '', at: '/' }} live={false} />
    </div>
  );
}
