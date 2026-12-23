// The editor's keyboard shortcuts. Only saving may fire while someone is typing.
const NOT_TEXT = ['button', 'checkbox', 'color', 'file', 'radio', 'range', 'reset', 'submit'];

export const isTyping = ({ target }) => Boolean(
  target?.isContentEditable
  || ['TEXTAREA', 'SELECT'].includes(target?.tagName)
  || (target?.tagName === 'INPUT' && !NOT_TEXT.includes(target.type))
);

export function shortcut(event) {
  const key = event.key?.toLowerCase();
  const held = event.ctrlKey || event.metaKey;
  if (held && key === 's') return 'save';
  if (isTyping(event)) return null;
  if (held) return { z: event.shiftKey ? 'redo' : 'undo', y: 'redo', ';': 'snap', "'": 'grid' }[key] || null;
  return key === 'g' && !event.altKey ? 'grid' : null;
}
