import { sizedBy } from '@/lib/boxLayout';
import { BOX_RULES, filledIn, styleOf } from '@/lib/blockStyle';
import { turned } from '@/lib/panelLook';
import { normalizeUnit } from '@/lib/units';

// How a box, a row, a grid and the page itself look, from what their owner set.

const PAGE_STARTS = {
  width: '100%', height: 'auto', minWidth: '100%', maxWidth: '100%', display: 'block', position: 'relative', zIndex: 1, visibility: 'visible',
  float: 'none', clear: 'none', boxSizing: 'content-box', overflow: 'visible', overflowX: 'visible', overflowY: 'visible', resize: 'none',
  margin: 0, padding: 0,
  border: 'none', borderWidth: 0, borderStyle: 'solid', borderColor: '#000000', borderCollapse: 'separate', borderSpacing: '0', borderRadius: 0,
  fontFamily: 'Arial', fontSize: 16, fontWeight: '400', fontStyle: 'normal', fontVariant: 'normal', fontStretch: 'normal', lineHeight: 1.4,
  letterSpacing: 0, wordSpacing: 0, textAlign: 'left', textDecoration: 'none', textTransform: 'none', textIndent: 0, textShadow: '',
  verticalAlign: 'baseline', whiteSpace: 'normal', wordBreak: 'normal', wordWrap: 'normal',
  color: '#000000', backgroundColor: 'white', background: 'white', backgroundImage: '', backgroundSize: 'auto', backgroundRepeat: 'repeat',
  backgroundPosition: '0% 0%', backgroundAttachment: 'scroll', backgroundClip: 'border-box', backgroundOrigin: 'padding-box',
  flexDirection: 'row', alignItems: 'stretch', alignContent: 'stretch', justifyContent: 'flex-start', gap: 0, gridAutoFlow: 'row', justifyItems: 'stretch',
  boxShadow: 'none', transform: 'none', opacity: 1,
  tabIndex: 0, contentEditable: false, draggable: false, spellCheck: true, translate: 'yes', dir: 'auto', hidden: false
};
const BOX_STARTS = {
  ...PAGE_STARTS, width: '200px', height: '200px', minWidth: '25px', maxWidth: undefined, minHeight: '25px', margin: '5px 0',
  stroke: 'none', strokeColor: '#000000', filter: 'none'
};

export const STARTS = {
  Root: { ...PAGE_STARTS, id: 'ROOT' },
  Box: BOX_STARTS,
  FlexBox: { ...BOX_STARTS, minWidth: '200px', minHeight: '200px' },
  GridBox: { ...BOX_STARTS, minWidth: '200px', minHeight: '200px' }
};

const NAMES = [
  'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'display', 'position', 'top', 'right', 'bottom', 'left', 'zIndex',
  'visibility', 'float', 'clear', 'boxSizing', 'overflow', 'overflowX', 'overflowY', 'resize', 'margin', 'padding',
  'borderWidth', 'borderStyle', 'borderColor', 'border', 'borderCollapse', 'borderSpacing', 'WebkitTextStroke', 'outline', 'borderRadius',
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'fontStretch', 'lineHeight', 'letterSpacing', 'wordSpacing',
  'textAlign', 'textDecoration', 'textTransform', 'textIndent', 'textShadow', 'verticalAlign', 'whiteSpace', 'wordBreak', 'wordWrap',
  'color', 'backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundRepeat', 'backgroundPosition', 'backgroundAttachment',
  'backgroundClip', 'backgroundOrigin',
  'flexDirection', 'flexWrap', 'alignItems', 'justifyContent', 'alignContent', 'gap', 'rowGap', 'columnGap',
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'order',
  'gridTemplateColumns', 'gridTemplateRows', 'gridTemplateAreas', 'gridAutoFlow', 'gridAutoColumns', 'gridAutoRows', 'gridColumn', 'gridRow',
  'gridColumnStart', 'gridColumnEnd', 'gridRowStart', 'gridRowEnd', 'gridArea', 'justifyItems', 'justifySelf', 'placeSelf', 'placeItems', 'placeContent',
  'boxShadow', 'transform', 'opacity', 'filter'
];

const cut = (p) => p.overflow && p.overflow !== 'visible';
const stroke = (p, line = '') => (p.stroke && p.stroke !== 'none' ? `${normalizeUnit(p.stroke, 'borderWidth')}${line} ${p.strokeColor}` : undefined);

const PAGE_RULES = {
  ...BOX_RULES,
  // One setting for both directions wins over a setting for each.
  overflow: (p) => (cut(p) ? p.overflow : undefined),
  overflowX: (p) => (cut(p) ? undefined : p.overflowX || 'visible'),
  overflowY: (p) => (cut(p) ? undefined : p.overflowY || 'visible')
};
const RULES = {
  ...PAGE_RULES,
  boxSizing: (p) => sizedBy(p.boxSizing, p.width),
  WebkitTextStroke: (p) => stroke(p),
  outline: (p) => stroke(p, ' solid')
};

export const boxLook = (p) => ({ ...styleOf(p, NAMES, RULES), ...turned(p), cursor: 'default' });

const PAGE_NAMES = NAMES.filter((name) => name !== 'filter');
export const pageLook = (p) => ({ ...styleOf(p, PAGE_NAMES, PAGE_RULES), position: 'relative', cursor: 'default' });

// Everything about a box that isn't its look. Visitors get no keyboard stop on a plain box.
export const boxAttributes = (p, live) => ({
  id: p.id,
  title: p.title,
  role: p.role,
  'aria-label': p.ariaLabel,
  'aria-describedby': p.ariaDescribedBy,
  'aria-labelledby': p.ariaLabelledBy,
  tabIndex: live ? p.tabIndex || undefined : p.tabIndex,
  accessKey: p.accessKey,
  contentEditable: p.contentEditable,
  draggable: p.draggable,
  spellCheck: p.spellCheck,
  translate: p.translate,
  dir: p.dir,
  lang: p.lang,
  hidden: p.hidden
});

export const startsAs = (name, chosen) => filledIn(STARTS[name], chosen);
