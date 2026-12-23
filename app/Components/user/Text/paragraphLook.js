import { filledIn, styleOf } from '@/lib/blockStyle';
import { panelLook } from '@/lib/panelLook';

// How a longer piece of writing looks, from what its owner set.

// What every new one is saved with.
export const NEW_PARAGRAPH = {
  content: '<p>Click to edit this paragraph. You can add <strong>bold</strong>, <em>italic</em>, links, lists, and more!</p>',
  width: '32rem', height: 'auto', minWidth: '', maxWidth: '', minHeight: '10rem', maxHeight: '', display: 'block',
  position: 'relative', top: '', right: '', bottom: '', left: '', zIndex: 1, margin: '10px 0', padding: '15px',
  borderWidth: 0, borderStyle: 'solid', borderColor: '#e0e0e0', borderRadius: 4, backgroundColor: 'transparent', boxShadow: 'none', opacity: 1,
  editorHeight: 300, className: '', id: '', title: ''
};
const STARTS = { ...NEW_PARAGRAPH, minHeight: '5rem' };

const NAMES = [
  'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'display', 'position', 'top', 'right', 'bottom', 'left', 'zIndex',
  'margin', 'padding', 'borderWidth', 'borderStyle', 'borderColor', 'borderRadius', 'backgroundColor', 'boxShadow', 'opacity', 'filter'
];

export const startsAs = (chosen) => filledIn(STARTS, chosen);

export const paragraphLook = (chosen) => ({
  position: 'relative', cursor: 'default',
  ...panelLook(styleOf(startsAs(chosen), NAMES), chosen, NEW_PARAGRAPH)
});

// While it's edited, a click has to reach the block and not a link inside it.
export const writingLook = (live) => ({ minHeight: '20px', ...(!live && { cursor: 'default', pointerEvents: 'none' }) });
