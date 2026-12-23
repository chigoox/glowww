// How the editor shows a page before it is kept: the page is drawn by /Preview/draft
// inside a frame of its own, so it has a real phone or computer width and nothing on
// it can touch the editor. The two talk only to each other.
export const DRAFT = '/Preview/draft';

export const tell = (who, message) => who?.postMessage({ from: 'site-studio-preview', ...message }, window.location.origin);

// Calls `hear` with messages from `who()`, which is asked each time because a frame's window can change.
export function listenTo(who, hear) {
  const got = ({ data, origin, source }) => {
    if (origin === window.location.origin && source === who() && data?.from === 'site-studio-preview') hear(data);
  };
  window.addEventListener('message', got);
  return () => window.removeEventListener('message', got);
}
