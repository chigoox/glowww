import { panelLook } from '@/lib/panelLook';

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

// What every new form is saved with.
export const NEW_FORM = {
  formTitle: 'Send us a message', formDescription: '', submitButtonText: 'Send',
  successMessage: 'Your message was sent. We will be in touch soon.', redirectAfterSubmit: false, redirectUrl: '', position: 'relative',
  top: 'auto', left: 'auto', right: 'auto', bottom: 'auto', zIndex: 'auto', width: '100%', minWidth: 'auto', maxWidth: '600px', height: 'auto',
  minHeight: 'auto', maxHeight: 'none', padding: '24px', paddingTop: '', paddingRight: '', paddingBottom: '', paddingLeft: '', margin: '0',
  marginTop: '', marginRight: '', marginBottom: '', marginLeft: '', backgroundColor: '#ffffff', backgroundImage: '', backgroundSize: 'cover',
  backgroundPosition: 'center', backgroundRepeat: 'no-repeat', backgroundAttachment: 'scroll', border: '1px solid #e8e8e8', borderTop: '',
  borderRight: '', borderBottom: '', borderLeft: '', borderRadius: '8px', borderTopLeftRadius: '', borderTopRightRadius: '',
  borderBottomLeftRadius: '', borderBottomRightRadius: '', borderColor: '#e8e8e8', borderStyle: 'solid', borderWidth: '1px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)', filter: 'none', backdropFilter: 'none', opacity: 1, transform: 'none', transformOrigin: 'center',
  scale: 1, rotate: 0, translateX: 0, translateY: 0, skewX: 0, skewY: 0, transition: 'all 0.3s ease', transitionProperty: 'all',
  transitionDuration: '0.3s', transitionTimingFunction: 'ease', transitionDelay: '0s', display: 'block', flexDirection: 'column',
  justifyContent: 'flex-start', alignItems: 'stretch', gap: '0px', flexWrap: 'nowrap', overflow: 'visible', overflowX: 'visible',
  overflowY: 'visible', submitButtonColor: '#1890ff', submitButtonSize: 'large', submitButtonWidth: '100%', className: ''
};

// Where a form's questions sit.
export const QUESTIONS_BOX = { display: 'flex', flexDirection: 'column', gap: 16, width: '100%' };
