'use client';

import { useRef } from 'react';
import { PageLink } from './MenuLinks';

const SIDES = ['left', 'right', 'top', 'bottom'];

// On a phone: a button that opens the pages on a panel over the page.
export default function PhoneMenu({ items, here, go, side, look, live }) {
  const panel = useRef(null);
  const close = () => panel.current.close();
  const all = items.flatMap((page) => [{ ...page, depth: 0 }, ...page.children.map((under) => ({ ...under, depth: under.depth + 1 }))]);

  return (
    <>
      <button type="button" className="site-menu-open" aria-label="Open the menu" aria-haspopup="dialog" onClick={() => { if (live) panel.current.showModal(); }}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      <dialog
        ref={panel} className={`site-menu-phone from-${SIDES.includes(side) ? side : 'right'}`} aria-label="Menu" style={look}
        onClick={(event) => { if (event.target === panel.current) close(); }}
      >
        <button type="button" className="site-menu-close" aria-label="Close the menu" onClick={close}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
        <ul>
          {all.map((page) => <li key={page.id}><PageLink page={page} here={here} go={go} onClick={close} style={page.depth ? { paddingLeft: 20 + page.depth * 20 } : undefined} /></li>)}
        </ul>
      </dialog>
    </>
  );
}
