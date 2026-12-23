import { filledIn, styleOf } from '@/lib/blockStyle';
import { panelLook } from '@/lib/panelLook';
import { wordsOn } from '@/lib/readable';

// What every new booking block is saved with. The services and prices themselves are never
// saved: they come from Boox each time the page is opened.
export const NEW_BOOKING = {
  business: '', buttonText: 'Book now', layout: 'list', showServices: true, showAbout: true, showAddOns: true, buttonColor: '#1f1f1f', buttonCorners: 8,
  // Left empty, these follow the words around them.
  nameFont: '', nameWeight: '', priceFont: '', priceWeight: '', priceColor: '', detailColor: '', lineColor: '', lineStyle: 'solid', lineWidth: 1,
  fontSize: '18px', fontWeight: '600', lineHeight: '1.3',
  position: 'relative', width: '100%', maxWidth: '640px', height: 'auto', padding: '16px 0', margin: '0', className: '', id: '', title: ''
};

const NAMES = [
  'position', 'top', 'right', 'bottom', 'left', 'zIndex', 'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'margin', 'padding',
  'borderWidth', 'borderStyle', 'borderColor', 'borderRadius', 'backgroundColor', 'boxShadow', 'opacity', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color'
];

export function bookingLook(given) {
  const props = filledIn(NEW_BOOKING, given);
  const parts = {
    '--name-font': props.nameFont, '--name-weight': props.nameWeight, '--price-font': props.priceFont, '--price-weight': props.priceWeight, '--price-color': props.priceColor,
    '--detail-color': props.detailColor, '--line-color': props.lineColor, '--line-style': props.lineStyle, '--line-width': `${props.lineWidth}px`
  };
  return {
    boxSizing: 'border-box',
    ...panelLook(styleOf(props, NAMES), given, NEW_BOOKING),
    ...Object.fromEntries(Object.entries(parts).filter(([, value]) => value))
  };
}

export const bookButtonLook = ({ buttonColor, buttonCorners }) => ({ backgroundColor: buttonColor, color: wordsOn(buttonColor), borderRadius: buttonCorners });
