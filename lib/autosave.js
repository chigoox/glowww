// Keeps the page being edited saved. It compares what is on the page with what was
// last saved successfully, so a save that fails is tried again instead of forgotten.
//   read()            the page as text, or null while there isn't one to read
//   save(id, text)    stores it; throws when it couldn't
//   show(state, why)  'saving' | 'saved' | 'failed'
export function autosaver({ read, save, show = () => {}, quiet = 3000, longest = 12000, retry = 15000, patience = 8000 }) {
  let page = null;
  let saved = null;
  let timer = null;
  let waitingSince = null;
  let saving = null;

  const unsaved = () => {
    const now = page === null ? null : read();
    return now === saved ? null : now;
  };

  const wait = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  };

  async function store(text) {
    const id = page;
    show('saving');
    // With no connection a save neither works nor fails. Say so; it goes through later.
    const slow = setTimeout(() => show('failed', new Error('No answer yet')), patience);
    try {
      await save(id, text);
    } catch (why) {
      show('failed', why);
      if (page !== null) wait(retry);
      return false;
    } finally {
      clearTimeout(slow);
    }
    if (page === id) saved = text;
    show('saved');
    return true;
  }

  // One save at a time, so an older copy can never land on top of a newer one.
  function run() {
    clearTimeout(timer);
    waitingSince = null;
    if (saving) return saving;
    const text = unsaved();
    if (text === null) return Promise.resolve(true);
    saving = store(text).finally(() => { saving = null; });
    return saving;
  }

  return {
    // What the editor shows right after opening a page counts as saved.
    opened(id) {
      clearTimeout(timer);
      waitingSince = null;
      page = id;
      saved = read();
    },
    edited() {
      if (page === null) return;
      waitingSince ??= Date.now();
      wait(Math.max(0, Math.min(quiet, waitingSince + longest - Date.now())));
    },
    // True once everything is stored, false when it couldn't be or takes too long.
    async saveNow() {
      let late;
      const tooLong = new Promise((resolve) => { late = setTimeout(() => resolve(false), patience); });
      let ok = true;
      while (ok && (saving || unsaved() !== null)) ok = await Promise.race([run(), tooLong]);
      clearTimeout(late);
      return ok;
    },
    waiting: () => Boolean(saving) || unsaved() !== null,
    stop() {
      clearTimeout(timer);
      page = null;
    }
  };
}
