'use client';

import { useState } from 'react';

const Arrow = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg>
);

// A link to one of the site's pages.
export function PageLink({ page, here, go, style, onClick }) {
  return <a href={go.to(page.path)} aria-current={page.id === here ? 'page' : undefined} style={style} onClick={(event) => { go.follow(event); onClick?.(); }}>{page.name}</a>;
}

// The pages in a row, or in a column, with the ones under a page behind a button.
export default function MenuLinks({ items, here, go, justify, vertical }) {
  const [open, setOpen] = useState(null);
  const close = () => setOpen(null);

  return (
    <nav className="site-menu-links" aria-label="Main">
      <ul className={`site-menu-pages ${vertical ? 'is-vertical' : ''}`} style={{ justifyContent: justify }}>
        {items.map((page) => (page.children.length ? (
          <li
            key={page.id} className={`has-under ${open === page.id ? 'is-open' : ''}`}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || open !== page.id) return;
              close();
              event.currentTarget.querySelector('button').focus();
            }}
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}
          >
            <PageLink page={page} here={here} go={go} />
            <button type="button" aria-expanded={open === page.id} aria-label={`Pages under ${page.name}`} onClick={() => setOpen(open === page.id ? null : page.id)}><Arrow /></button>
            <ul className="site-menu-under">
              {page.children.map((under) => <li key={under.id}><PageLink page={under} here={here} go={go} style={under.depth ? { marginLeft: under.depth * 16 } : undefined} /></li>)}
            </ul>
          </li>
        ) : <li key={page.id}><PageLink page={page} here={here} go={go} /></li>))}
      </ul>
    </nav>
  );
}
