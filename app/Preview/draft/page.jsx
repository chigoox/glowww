'use client';
import { useEffect, useRef, useState } from 'react';
import { Editor, Frame, useEditor } from '@craftjs/core';
import { blocks } from '../../Components/user/blocks';
import { MultiSelectProvider } from '../../Components/utils/context/MultiSelectContext';
import { PagesProvider } from '../../Components/utils/context/PagesContext';
import { listenTo, tell } from '@/lib/pagePreview';
import { phoneReady } from '@/lib/phoneLayout';
import '@/app/Components/user/phone.css';

const HOME = [{ key: 'home', name: 'Home', path: '/', isHome: true }];
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MENU = 72;
// Moves only this page. Scrolling a part into view would move the editor around it too.
const goTo = (part) => {
  const there = part === 'top' ? document.body : document.getElementById(part);
  if (!there) return false;
  const top = part === 'top' ? 0 : there.getBoundingClientRect().top + window.scrollY - MENU;
  window.scrollTo({ top, behavior: calm() ? 'auto' : 'smooth' });
  return true;
};

function Page({ page, part }) {
  const { actions } = useEditor();
  const [first] = useState(page);
  const drawn = useRef(page);
  const at = useRef(null);

  useEffect(() => {
    if (drawn.current !== page) {
      drawn.current = page;
      actions.history.ignore().deserialize(page);
    }
    // A part can be asked for before there is anything in it, so keep trying as the page grows.
    const soon = setTimeout(() => { if (part && at.current !== part && goTo(part)) at.current = part; }, 60);
    return () => clearTimeout(soon);
  }, [page, part, actions]);

  return <Frame data={first} />;
}

// Nothing here leads away from the page being built.
function stay(event) {
  const link = event.target.closest('a[href]');
  if (!link) return;
  event.preventDefault();
  const to = link.getAttribute('href');
  if (to.startsWith('#')) goTo(to.slice(1) || 'top');
}

export default function DraftPage() {
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    const stop = listenTo(() => window.parent, ({ page, siteName, part }) => setDraft({ page: JSON.stringify(phoneReady(page)), siteName, part }));
    tell(window.parent, { ready: true });
    return stop;
  }, []);

  return draft && (
    <div onClickCapture={stay}>
      <PagesProvider pages={HOME} siteName={draft.siteName}>
        <Editor enabled={false} resolver={blocks}>
          <MultiSelectProvider><Page page={draft.page} part={draft.part} /></MultiSelectProvider>
        </Editor>
      </PagesProvider>
    </div>
  );
}
