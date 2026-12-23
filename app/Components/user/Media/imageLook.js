import { filledIn, styleOf } from '@/lib/blockStyle';
import { panelLook } from '@/lib/panelLook';

// How a picture looks, from what its owner set.

// What stands in a new picture until its owner chooses one: a plain drawing of a picture,
// kept here so no page ever shows, or waits for, somebody else's.
export const PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200"><path fill="#e5e5e5" d="M0 0h300v200H0z"/><path fill="#c4c4c4" d="m92 138 38-50 24 30 14-16 40 36z"/><circle cx="182" cy="76" r="11" fill="#c4c4c4"/></svg>')}`;

// What every new picture is saved with.
export const NEW_IMAGE = {
  src: PLACEHOLDER, alt: '', width: 300, height: 200, minWidth: 50, maxWidth: 10000, minHeight: 50, maxHeight: 10000,
  position: 'relative', zIndex: 1, margin: 0, padding: 0, borderWidth: 0, borderStyle: 'solid', borderColor: '#e0e0e0', borderRadius: 4,
  boxShadow: 'none', opacity: 1, objectFit: 'cover', objectPosition: 'center', title: '', className: ''
};
const STARTS = { ...NEW_IMAGE, maxWidth: undefined, maxHeight: undefined, display: 'block' };

const NAMES = [
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'display', 'position', 'top', 'right', 'bottom', 'left', 'zIndex',
  'margin', 'padding', 'borderWidth', 'borderStyle', 'borderColor', 'borderRadius', 'boxShadow', 'opacity', 'filter', 'objectFit', 'objectPosition'
];

export const startsAs = (chosen) => filledIn(STARTS, chosen);

export const imageLook = (chosen) => ({
  cursor: 'default', userSelect: 'none', pointerEvents: 'auto',
  ...panelLook(styleOf(startsAs(chosen), NAMES), chosen, NEW_IMAGE)
});

// The picture itself fills the block. See-through is the block's job: on both it counts twice.
export const pictureLook = ({ objectFit, objectPosition, borderRadius }) => ({
  width: '100%', height: '100%', objectFit, objectPosition, display: 'block', pointerEvents: 'none', borderRadius
});
