import { styleOf } from '@/lib/blockStyle';
import { panelLook } from '@/lib/panelLook';

// What every new slideshow is saved with.
export const NEW_SLIDES = {
  width: '30rem', height: 300, minWidth: 200, maxWidth: '', minHeight: 200, maxHeight: '', position: 'relative', top: '', left: '', right: '', bottom: '',
  zIndex: 1, margin: '10px 0', padding: 0, borderRadius: 8, backgroundColor: '#000000', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
  slides: [], autoplay: false, autoplayInterval: 3000, showArrows: true, showDots: true, infinite: true, transition: 'slide', transitionDuration: 500, swipeToSlide: true,
  imageStyles: { objectFit: 'cover', objectPosition: 'center', borderRadius: 0, opacity: 1, filter: '' },
  videoStyles: { autoplay: false, controls: true, loop: false, muted: true, objectFit: 'cover', objectPosition: 'center', borderRadius: 0, opacity: 1 },
  captionStyles: {
    fontFamily: 'Arial, sans-serif', fontSize: 16, fontWeight: 'normal', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.7)', padding: '12px 16px', borderRadius: 4,
    textAlign: 'center', lineHeight: 1.4, boxShadow: '0 2px 8px rgba(0,0,0,0.3)', backdropFilter: 'blur(5px)', border: 'none'
  },
  className: '', id: '', title: ''
};

const NAMES = [
  'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'position', 'top', 'left', 'right', 'bottom', 'zIndex', 'margin', 'padding',
  'borderRadius', 'backgroundColor', 'border', 'boxShadow'
];

export const slidesLook = (given) => ({
  position: 'relative', cursor: 'default', userSelect: 'none', pointerEvents: 'auto', overflow: 'hidden', ...panelLook(styleOf(given, NAMES), given, NEW_SLIDES)
});

// "top-left", "center-center", "bottom-right" and so on, clear of the dots.
export function captionPlace(where, dots) {
  const [down, across] = (/^(top|center|bottom)-(left|center|right)$/.test(where) ? where : 'bottom-center').split('-');
  const shift = [across === 'center' ? '-50%' : '0', down === 'center' ? '-50%' : '0'];
  return {
    position: 'absolute', zIndex: 2, maxWidth: '80%',
    ...(down === 'center' ? { top: '50%' } : { [down]: down === dots ? 44 : 20 }), ...(across === 'center' ? { left: '50%' } : { [across]: 20 }),
    ...(shift.join() !== '0,0' && { transform: `translate(${shift.join(', ')})` })
  };
}
