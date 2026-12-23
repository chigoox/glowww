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
  if (event.altKey) return null;
  // Buttons and sliders in a dialog or a side panel can have the focus while a block is still picked.
  if (key === 'delete' || key === 'backspace') return event.target?.closest?.('[role="dialog"], [data-panel]') ? null : 'delete';
  return key === 'g' ? 'grid' : null;
}
