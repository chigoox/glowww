import { panelLook } from '@/lib/panelLook';

// A block's settings over the ones every new block starts with.
export const filledIn = (defaults, given) => ({ ...defaults, ...Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined)) });

const unless = (off, value) => (value === off ? undefined : value);

// The look of a form's box, from the settings saved with it.
export function boxStyle(p, starts) {
  const flexible = p.display.includes('flex') && {
    flexDirection: p.flexDirection, justifyContent: p.justifyContent, alignItems: p.alignItems, gap: p.gap, flexWrap: p.flexWrap
  };
  const eased = p.transitionProperty !== 'all' || p.transitionDuration !== '0.3s' || p.transitionTimingFunction !== 'ease' || p.transitionDelay !== '0s';
  const moved = p.translateX || p.translateY || p.skewX || p.skewY;

  return panelLook({
    boxSizing: 'border-box', position: unless('static', p.position) || 'relative', display: p.display,
    top: unless('auto', p.top), left: unless('auto', p.left), right: unless('auto', p.right), bottom: unless('auto', p.bottom), zIndex: unless('auto', p.zIndex),
    width: p.width, minWidth: unless('auto', p.minWidth), maxWidth: p.maxWidth,
    height: unless('auto', p.height), minHeight: unless('auto', p.minHeight), maxHeight: unless('none', p.maxHeight),
    padding: p.padding, margin: p.margin,
    backgroundColor: p.backgroundColor, backgroundImage: p.backgroundImage ? `url(${p.backgroundImage})` : undefined,
    backgroundSize: p.backgroundSize, backgroundPosition: p.backgroundPosition, backgroundRepeat: p.backgroundRepeat, backgroundAttachment: p.backgroundAttachment,
    borderWidth: p.borderWidth, borderStyle: p.borderStyle, borderColor: p.borderColor, borderRadius: p.borderRadius,
    boxShadow: p.boxShadow, filter: unless('none', p.filter), backdropFilter: unless('none', p.backdropFilter), opacity: p.opacity,
    transform: unless('none', p.transform) || (moved ? `translate(${p.translateX}px, ${p.translateY}px) skew(${p.skewX}deg, ${p.skewY}deg)` : undefined),
    transformOrigin: p.transformOrigin,
    transition: eased ? `${p.transitionProperty} ${p.transitionDuration} ${p.transitionTimingFunction} ${p.transitionDelay}` : p.transition,
    overflowX: unless('visible', p.overflowX) || unless('visible', p.overflow), overflowY: unless('visible', p.overflowY) || unless('visible', p.overflow),
    ...flexible
  }, p, starts);
}
