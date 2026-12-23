'use client';

import { useEffect, useRef, useState } from 'react';
import { opensHere } from '@/lib/booxAddress';

// Starts a booking without leaving the page where Boox allows that, and by going to Boox
// where it doesn't. It is an ordinary link either way, so it works before the page is ready.
export default function BookButton({ to, name, behind, live, look, children }) {
  const [open, setOpen] = useState(false);
  const windowRef = useRef(null);
  const title = name ? `Book with ${name}` : 'Book';

  useEffect(() => {
    if (open) windowRef.current?.showModal();
  }, [open]);

  const press = (event) => {
    if (!live) return event.preventDefault();
    // Somebody opening it in a new tab gets their new tab.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !opensHere(window.location.origin)) return;
    event.preventDefault();
    setOpen(true);
  };

  return (
    <>
      <a href={to} className="site-book" style={look} onClick={press}>{children}</a>
      {open && (
        <dialog ref={windowRef} className="site-booking-window" aria-label={title} onClose={() => setOpen(false)}>
          <header>
            <p>{title}</p>
            <button type="button" onClick={() => windowRef.current?.close()}>Close</button>
          </header>
          <iframe src={`${to}?embed=1&theme=light`} title={title} style={{ backgroundColor: behind || '#ffffff' }} />
        </dialog>
      )}
    </>
  );
}
