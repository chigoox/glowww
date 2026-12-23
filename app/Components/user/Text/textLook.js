import { SIDES, filledIn, styleOf } from '@/lib/blockStyle';
import { turned } from '@/lib/panelLook';

// How a text block looks, from what its owner set.

export const STARTS = {
  text: 'Edit this text',
  width: '16rem', height: 'auto', display: 'block', position: 'relative', zIndex: 1, visibility: 'visible', float: 'none', clear: 'none',
  boxSizing: 'content-box', overflow: 'visible', overflowX: 'visible', overflowY: 'visible', resize: 'none', scrollBehavior: 'auto',
  margin: '5px 0', padding: '10px', border: 'none', borderStyle: 'solid', borderCollapse: 'separate', borderSpacing: '0', borderRadius: 0,
  fontFamily: 'Arial', fontSize: 16, fontWeight: '400', fontStyle: 'normal', fontVariant: 'normal', fontStretch: 'normal', lineHeight: 1.4,
  letterSpacing: 0, wordSpacing: 0, textAlign: 'left', textDecoration: 'none', textTransform: 'none', textIndent: 0, textShadow: '',
  textStrokeEnabled: false, textStrokeWidth: 0, textStrokeColor: '#000000',
  verticalAlign: 'baseline', whiteSpace: 'normal', wordBreak: 'normal', wordWrap: 'normal',
  color: '#000000', backgroundColor: 'transparent', backgroundSize: 'auto', backgroundRepeat: 'repeat', backgroundPosition: '0% 0%',
  backgroundAttachment: 'scroll', backgroundClip: 'border-box', backgroundOrigin: 'padding-box',
  flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'stretch', alignContent: 'stretch', justifyContent: 'flex-start',
  gap: 0, rowGap: 0, columnGap: 0, gridAutoFlow: 'row', justifyItems: 'stretch',
  listStyleType: 'disc', listStylePosition: 'outside', listStyleImage: 'none', tableLayout: 'auto', captionSide: 'top', emptyCells: 'show',
  transform: 'none', transformOrigin: '50% 50%', opacity: 1, boxShadow: 'none', mixBlendMode: 'normal', backgroundBlendMode: 'normal',
  cursor: 'auto', pointerEvents: 'auto', userSelect: 'auto', touchAction: 'auto', objectFit: 'fill', objectPosition: '50% 50%',
  scrollSnapType: 'none', scrollSnapAlign: 'none',
  className: '', spellCheck: true, translate: true, tabIndex: 0, dir: 'auto', accessKey: '', lang: '', role: '',
  ariaLabel: '', ariaDescribedBy: '', ariaLabelledBy: '', dataAttributes: {}, textBindingPath: '', textBindingScope: 'local'
};

const NAMES = [
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'display', 'position', 'top', 'right', 'bottom', 'left', 'zIndex',
  'visibility', 'float', 'clear', 'boxSizing', 'overflow', 'overflowX', 'overflowY', 'resize', 'scrollBehavior', 'margin', 'padding',
  'borderWidth', 'borderStyle', 'borderColor', 'border', 'borderCollapse', 'borderSpacing', 'borderRadius',
  'fontVariant', 'fontStretch', 'lineHeight', 'letterSpacing', 'wordSpacing', 'textAlign', 'textDecoration', 'textTransform', 'textIndent',
  'verticalAlign', 'whiteSpace', 'wordBreak', 'wordWrap',
  'backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundRepeat', 'backgroundPosition', 'backgroundAttachment', 'backgroundClip', 'backgroundOrigin',
  'flexDirection', 'flexWrap', 'alignItems', 'justifyContent', 'alignContent', 'gap', 'rowGap', 'columnGap',
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'order',
  'gridTemplateColumns', 'gridTemplateRows', 'gridTemplateAreas', 'gridAutoFlow', 'gridAutoColumns', 'gridAutoRows', 'justifyItems', 'placeItems', 'placeContent',
  'gridColumn', 'gridRow', 'gridColumnStart', 'gridColumnEnd', 'gridRowStart', 'gridRowEnd', 'gridArea', 'justifySelf', 'placeSelf',
  'listStyleType', 'listStylePosition', 'listStyleImage', 'tableLayout', 'captionSide', 'emptyCells',
  'transform', 'transformOrigin', 'transition', 'animation', 'opacity', 'filter', 'backdropFilter', 'boxShadow', 'clipPath', 'mask',
  'mixBlendMode', 'backgroundBlendMode', 'cursor', 'pointerEvents', 'userSelect', 'touchAction',
  'content', 'quotes', 'counterReset', 'counterIncrement', 'objectFit', 'objectPosition', 'scrollSnapType', 'scrollSnapAlign'
];

const RULES = {
  ...SIDES,
  backgroundColor: (p) => (p.backgroundColor !== 'transparent' ? p.backgroundColor : p.background)
};

export const startsAs = (chosen) => filledIn(STARTS, chosen);

export const textLook = (p) => ({ ...styleOf(p, NAMES, RULES), ...turned(p), cursor: 'default' });

// The letters are styled apart from their block, so the block's own controls keep theirs.
export const letterLook = (p) => styleOf(p, ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'color', 'textShadow', 'WebkitTextStroke'], {
  WebkitTextStroke: ({ textStrokeEnabled, textStrokeWidth, textStrokeColor }) => (textStrokeEnabled ? `${textStrokeWidth}px ${textStrokeColor}` : undefined)
});

export const WORDS_BOX = { display: 'block', width: '100%', minHeight: '1em' };

// What the words sit in: a real heading when the owner chose one.
export const headingOf = ({ heading }) => ([1, 2, 3].includes(Number(heading)) ? `h${heading}` : 'div');
export const wordsIn = (tag) => (tag === 'div' ? 'p' : 'span'); // A heading can't hold a paragraph.
export const linesOf = (text) => (String(text).includes('\n') ? { whiteSpace: 'pre-line' } : undefined);

export const textAttributes = (p, live) => ({
  id: p.id,
  title: p.title,
  role: p.role,
  'aria-label': p.ariaLabel,
  'aria-describedby': p.ariaDescribedBy,
  'aria-labelledby': p.ariaLabelledBy,
  tabIndex: live ? p.tabIndex || undefined : p.tabIndex,
  accessKey: p.accessKey,
  draggable: false,
  spellCheck: p.spellCheck,
  translate: p.translate ? 'yes' : 'no',
  dir: p.dir,
  lang: p.lang,
  hidden: p.hidden,
  ...Object.fromEntries(Object.entries(p.dataAttributes || {}).map(([name, value]) => [`data-${name}`, value]))
});

// What every new one is saved with.
export const NEW_TEXT = {
  text: 'Edit this text',
  width: '16rem',
  height: 'auto',
  display: 'block',
  position: 'relative',
  // removed default top/left so undefined distinguishes untouched
  zIndex: 1,
  visibility: 'visible',
  float: 'none',
  clear: 'none',
  boxSizing: 'content-box',
  overflow: 'visible', overflowX: 'visible', overflowY: 'visible', resize: 'none', scrollBehavior: 'auto',
  margin: '5px 0', padding: '10px',
  border: 'none', borderWidth: 0, borderStyle: 'solid', borderColor: '#000000', borderTopWidth: 0, borderRightWidth: 0, borderBottomWidth: 0, borderLeftWidth: 0,
  borderTopStyle: 'solid', borderRightStyle: 'solid', borderBottomStyle: 'solid', borderLeftStyle: 'solid',
  borderTopColor: '#000000', borderRightColor: '#000000', borderBottomColor: '#000000', borderLeftColor: '#000000',
  borderCollapse: 'separate', borderSpacing: '0', borderRadius: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0,
  fontFamily: 'Arial', fontSize: 16, fontWeight: '400', fontStyle: 'normal', fontVariant: 'normal', fontStretch: 'normal', lineHeight: 1.4,
  letterSpacing: 0, wordSpacing: 0, textAlign: 'left', textDecoration: 'none', textTransform: 'none', textIndent: 0, textShadow: '', textShadowColor: '#000000', textShadowOffsetX: 0, textShadowOffsetY: 0,
  textStrokeEnabled: false, textStrokeWidth: 0, textStrokeColor: '#000000', boxShadowColor: '#000000', boxShadowOffsetX: 0, boxShadowOffsetY: 0,
  verticalAlign: 'baseline', whiteSpace: 'normal', wordBreak: 'normal', wordWrap: 'normal', color: '#000000', backgroundColor: 'transparent', background: '', backgroundImage: '', backgroundSize: 'auto', backgroundRepeat: 'repeat', backgroundPosition: '0% 0%', backgroundAttachment: 'scroll', backgroundClip: 'border-box', backgroundOrigin: 'padding-box',
  flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'stretch', alignContent: 'stretch', justifyContent: 'flex-start', gap: 0, rowGap: 0, columnGap: 0,
  flex: '', flexGrow: 0, flexShrink: 1, flexBasis: 'auto', alignSelf: 'auto', order: 0,
  gridTemplateColumns: '', gridTemplateRows: '', gridTemplateAreas: '', gridAutoFlow: 'row', gridAutoColumns: '', gridAutoRows: '', justifyItems: 'stretch', placeItems: 'auto', placeContent: 'auto',
  gridColumn: '', gridRow: '', gridColumnStart: '', gridColumnEnd: '', gridRowStart: '', gridRowEnd: '', gridArea: '', justifySelf: 'auto', placeSelf: 'auto',
  listStyleType: 'disc', listStylePosition: 'outside', listStyleImage: 'none', tableLayout: 'auto', captionSide: 'top', emptyCells: 'show',
  transform: 'none', transformOrigin: '50% 50%', transition: '', animation: '', opacity: 1, filter: '', backdropFilter: '', boxShadow: 'none', clipPath: '', mask: '', mixBlendMode: 'normal', backgroundBlendMode: 'normal',
  cursor: 'auto', pointerEvents: 'auto', userSelect: 'auto', touchAction: 'auto', content: '', quotes: '', counterReset: '', counterIncrement: '', objectFit: 'fill', objectPosition: '50% 50%', scrollSnapType: 'none', scrollSnapAlign: 'none',
  src: '', alt: '', href: '', placeholder: '', title: '', id: '', className: '', target: '', rel: '', type: '', value: '', name: '', disabled: false, required: false, readonly: false, multiple: false, checked: false, selected: false, hidden: false, contentEditable: false, draggable: false, spellCheck: true, translate: true, tabIndex: 0, heading: '', accessKey: '', dir: 'auto', lang: '', role: '', ariaLabel: '', ariaDescribedBy: '', ariaLabelledBy: '', dataAttributes: {}, textBindingPath: '', textBindingScope: 'local'
};
