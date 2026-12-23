import { styleOf } from '@/lib/blockStyle';
import { panelLook } from '@/lib/panelLook';

// What every new video is saved with.
export const NEW_VIDEO = {
  width: '400px', height: '200px', videoSrc: '', videoType: 'url', autoplay: false, controls: true, loop: false, muted: false, preload: 'metadata',
  poster: '', objectFit: 'cover', minWidth: '', maxWidth: '', minHeight: '200px', maxHeight: '', display: 'block', position: 'relative',
  top: '', right: '', bottom: '', left: '', zIndex: 1, margin: '10px 0', padding: '0', borderWidth: 0, borderStyle: 'solid', borderColor: '#e0e0e0',
  borderRadius: 8, backgroundColor: '#ffffff', boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)', opacity: 1, className: '', id: '', title: ''
};

const NAMES = [
  'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'display', 'position', 'top', 'right', 'bottom', 'left', 'zIndex', 'margin', 'padding',
  'borderWidth', 'borderStyle', 'borderColor', 'borderRadius', 'backgroundColor', 'boxShadow', 'opacity'
];

export const videoLook = (given) => ({
  position: 'relative', cursor: 'default', userSelect: 'none', pointerEvents: 'auto', ...panelLook(styleOf(given, NAMES), given, NEW_VIDEO)
});

// The player's own frame inside the block.
export const screenLook = ({ minHeight }) => ({
  width: '100%', height: '100%', minHeight: styleOf({ minHeight }, ['minHeight']).minHeight || '200px', position: 'relative', overflow: 'hidden', borderRadius: 'inherit'
});
