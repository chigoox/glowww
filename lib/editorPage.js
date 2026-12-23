// The page as the editor needs it: every part whole, and the page itself full width.
const FULL_WIDTH = { canvas: true, width: '100%', minWidth: '100%', maxWidth: '100%', position: 'relative', display: 'block' };
const BLANK = { type: { resolvedName: 'Root' }, props: { padding: 0, margin: 0, minHeight: '100vh', background: '#ffffff' } };

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const typeOf = (type) => (isObject(type) ? type : { resolvedName: String(type) });

const whole = (id, part, there) => ({
  type: typeOf(part.type || 'Root'),
  isCanvas: Boolean(part.isCanvas),
  props: isObject(part.props) ? part.props : {},
  displayName: part.displayName || id,
  custom: part.custom || {},
  parent: part.parent || null,
  nodes: (Array.isArray(part.nodes) ? part.nodes : []).filter(there),
  linkedNodes: Object.fromEntries(Object.entries(part.linkedNodes || {}).filter(([, child]) => there(child))),
  ...(part.hidden ? { hidden: true } : {})
});

// A new page has nothing stored yet. Anything else without a ROOT is damaged, and
// showing it as blank would let the next save wipe what is there.
export function editorPage(content) {
  const isNew = content == null || (isObject(content) && !Object.keys(content).length);
  const parts = isNew ? { ROOT: BLANK } : content;
  if (!isObject(parts) || !isObject(parts.ROOT)) throw new Error('This page is damaged and can’t be opened.');

  const page = {};
  for (const [id, part] of Object.entries(parts)) if (isObject(part)) page[id] = whole(id, part, (child) => isObject(parts[child]));
  page.ROOT = { ...page.ROOT, isCanvas: true, props: { ...page.ROOT.props, ...FULL_WIDTH } };
  return page;
}

export const cannotSave = (error) => (/longer than|exceeds the maximum/i.test(error?.message || '')
  ? 'This page is too big to save. Large pictures pasted into the page are the usual cause: remove one and upload it instead.'
  : 'Your changes couldn’t be saved. Keep this tab open and we’ll keep trying.');

// Blocks on this page that the editor has no code for. It can't show such a page.
export const unknownBlocks = (page, known) => [...new Set(Object.values(page).map(({ type }) => type.resolvedName))].filter((name) => !known.includes(name));
