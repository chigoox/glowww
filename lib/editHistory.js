// The list behind "Edit history": what each edit did, and which one the page is at.
// Pages are compared as text, the way the editor hands them over.
const MOST = 100;

const nameOf = (part) => part?.displayName || part?.type?.resolvedName || 'a block';
const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);

function whatChanged(before, after) {
  const [was, is] = [JSON.parse(before), JSON.parse(after)];
  const added = Object.keys(is).find((id) => !was[id]);
  if (added) return `Added ${nameOf(is[added])}`;
  const removed = Object.keys(was).find((id) => !is[id]);
  if (removed) return `Removed ${nameOf(was[removed])}`;
  const changed = Object.keys(is).find((id) => !same(was[id].props, is[id].props));
  if (changed) return `Changed ${nameOf(is[changed])}`;
  return 'Moved something';
}

export const startHistory = (page) => ({ at: 0, entries: [{ id: 0, did: 'Opened the page', when: Date.now(), page }] });

export function record(history, page) {
  const { at, entries } = history;
  if (page === entries[at].page) return history;
  // One step away from here is an undo or a redo.
  const step = [at - 1, at + 1].find((index) => entries[index]?.page === page) ?? entries.findIndex((entry) => entry.page === page);
  if (step !== -1) return { at: step, entries };
  const kept = [...entries.slice(0, at + 1), { id: entries[at].id + 1, did: whatChanged(entries[at].page, page), when: Date.now(), page }].slice(-MOST);
  return { at: kept.length - 1, entries: kept };
}
