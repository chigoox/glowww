'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPage, deletePage, getPage, getSitePages, updatePage } from '@/lib/sites';
import { autosaver } from '@/lib/autosave';
import { record, startHistory } from '@/lib/editHistory';
import { cannotSave, editorPage, unknownBlocks } from '@/lib/editorPage';
import { pageKey } from '@/lib/pageList';

const cannotOpen = (page, why) => `${page?.name ? `“${page.name}”` : 'The page'} couldn’t be opened. ${why}`;
const refusal = (why) => Object.assign(new Error(why), { refusal: true });

// The pages of a site and the one on screen: opening it, and keeping it saved.
// `edited` has to be called whenever something on the page changes.
export default function useOpenPage({ uid, siteId, query, actions }) {
  const [pages, setPages] = useState([]);
  const [shown, setShown] = useState(null); // { id, text, turn }
  const [opening, setOpening] = useState(true);
  const [problem, setProblem] = useState(null); // { message, retry }
  const [save, setSave] = useState({});
  const [history, setHistory] = useState(null);
  const turn = useRef(0);
  const noting = useRef(null);
  const editor = useRef({});
  editor.current = { query, actions, pages };

  const saver = useMemo(() => autosaver({
    read: () => {
      const page = editor.current.query.serialize();
      return page.includes('"ROOT"') ? page : null;
    },
    save: (id, page) => updatePage(uid, siteId, id, { content: JSON.parse(page), lastModified: new Date() }),
    show: (state, why) => setSave({ state, why: why && cannotSave(why), at: new Date() })
  }), [uid, siteId]);

  // The page being left stays open, and is saved, until the next one is ready.
  const open = useCallback(async (id, among = editor.current.pages) => {
    const mine = turn.current += 1;
    const page = among.find((one) => one.id === id);
    const fail = (why) => mine === turn.current && (setOpening(false), setProblem({ message: cannotOpen(page, why), retry: () => open(id, among) }));
    setOpening(true);
    setProblem(null);
    let text;
    try {
      const next = editorPage((await getPage(uid, siteId, id)).content);
      const [unknown] = unknownBlocks(next, Object.keys(editor.current.query.getOptions().resolver));
      if (unknown) throw refusal(`It has a “${unknown}” block, which this editor doesn’t know.`);
      text = JSON.stringify(next);
    } catch (error) {
      console.error('Could not open page', id, error);
      return fail(error.refusal ? error.message : 'Check your connection and try again.');
    }
    if (!(await saver.saveNow())) return fail('The page you’re on has changes that aren’t saved yet.');
    if (mine !== turn.current) return undefined;
    saver.stop();
    return setShown({ id, text, turn: mine });
  }, [uid, siteId, saver]);

  // Runs once the page is on the canvas.
  useEffect(() => {
    if (!shown) return;
    clearTimeout(noting.current);
    editor.current.actions.history.clear();
    saver.opened(shown.id);
    setHistory(startHistory(editor.current.query.serialize()));
    setSave({});
    setOpening(false);
  }, [shown, saver]);

  const edited = useCallback(() => {
    saver.edited();
    clearTimeout(noting.current);
    noting.current = setTimeout(() => setHistory((before) => before && record(before, editor.current.query.serialize())), 300);
  }, [saver]);

  const start = useCallback(async () => {
    setOpening(true);
    setProblem(null);
    try {
      let all = await getSitePages(uid, siteId);
      if (!all.length) all = [await createPage(uid, siteId, { name: 'Home', slug: 'home', isHome: true, content: editorPage() })];
      setPages(all);
      await open((all.find((page) => pageKey(page) === 'home') || all[0]).id, all);
    } catch (error) {
      console.error('Could not load the pages of this site', error);
      setOpening(false);
      setProblem({ message: 'This site’s pages couldn’t be loaded. Check your connection and try again.', retry: start });
    }
  }, [uid, siteId, open]);

  useEffect(() => { start(); }, [start]);

  useEffect(() => {
    const warn = (event) => { if (saver.waiting()) event.preventDefault(); };
    const hidden = () => { if (document.visibilityState === 'hidden') saver.saveNow(); };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('visibilitychange', hidden);
      saver.saveNow();
      saver.stop();
    };
  }, [saver]);

  const add = async (page) => {
    const made = await createPage(uid, siteId, { ...page, content: editorPage() });
    const all = [...pages, made];
    setPages(all);
    await open(made.id, all);
  };

  const rename = async (id, name) => {
    await updatePage(uid, siteId, id, { name });
    setPages((before) => before.map((page) => (page.id === id ? { ...page, name } : page)));
  };

  const remove = async (id) => {
    await deletePage(uid, siteId, id);
    const rest = pages.filter((page) => page.id !== id);
    setPages(rest);
    if (id !== shown?.id) return;
    saver.stop();
    setShown(null);
    await open((rest.find((page) => pageKey(page) === 'home') || rest[0]).id, rest);
  };

  return {
    pages, shown, opening, problem, save, history,
    page: pages.find((page) => page.id === shown?.id),
    dismissProblem: () => setProblem(null),
    open, add, rename, remove, edited, saveNow: saver.saveNow
  };
}
