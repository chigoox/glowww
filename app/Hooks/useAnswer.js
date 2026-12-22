import { useCallback, useEffect, useRef, useState } from 'react';
import { askServer } from '@/lib/authFetch';

// Loads something from our own API for a screen: { answer, error, loading, reload }.
// Pass null to wait. A late answer to an old address is dropped.
export default function useAnswer(url) {
  const [state, setState] = useState({ url: null });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (!url) return;
    const turn = ++latest.current;
    setState((before) => ({ url, answer: before.url === url ? before.answer : undefined, loading: true }));
    try {
      const answer = await askServer('GET', url);
      if (turn === latest.current) setState({ url, answer, loading: false });
    } catch (error) {
      console.error(error);
      if (turn === latest.current) setState({ url, error, loading: false });
    }
  }, [url]);

  useEffect(() => {
    reload();
    return () => { latest.current += 1; };
  }, [reload]);

  const current = state.url === url;
  return { answer: current ? state.answer : undefined, error: current ? state.error : undefined, loading: Boolean(url) && (!current || state.loading), reload };
}
