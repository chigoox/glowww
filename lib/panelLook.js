import { borderParts, sidesOf } from './blockSides';

const ALL_SIDES = ['padding', 'margin', 'borderWidth', 'borderStyle', 'borderColor', 'borderRadius'];
const EDGES = ['Top', 'Right', 'Bottom', 'Left'];
const ADDED = ['minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'zIndex', 'opacity', 'boxShadow', 'filter', 'visibility', 'overflow',
  'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat',
  'fontFamily', 'fontSize', 'fontWeight', 'color', 'lineHeight', 'letterSpacing', 'textAlign', 'textDecoration', 'fontStyle', 'gridTemplateColumns', 'justifyItems'];

const said = (value) => value !== undefined && value !== null && value !== '';

// `drawn` is the style a block worked out for itself. This lays what the Style panel
// saved over it: single sides, and whatever the block does not draw on its own. A setting
// still at the value every new block starts with counts as never changed, so pages saved
// before keep their look.
export function panelLook(drawn, given, starts) {
  const { border, ...style } = Object.fromEntries(Object.entries(drawn).filter(([, value]) => said(value)));
  const edged = EDGES.some((edge) => ['Width', 'Style', 'Color'].some((what) => said(given[`border${edge}${what}`])));
  if (said(border)) Object.assign(style, edged ? borderParts(border) : { border });

  const own = { ...given };
  for (const name of ALL_SIDES) own[name] = style[name];
  for (const edge of edged ? EDGES : []) {
    if (!style[`border${edge}`]) continue;
    for (const [name, value] of Object.entries(borderParts(style[`border${edge}`]))) {
      const side = name.replace('border', `border${edge}`);
      if (!said(own[side])) own[side] = value;
    }
    delete style[`border${edge}`];
  }
  for (const edge of EDGES) {
    const line = given[`border${edge}Style`] || style.borderStyle || 'none';
    if (parseFloat(given[`border${edge}Width`]) > 0 && line === 'none') own[`border${edge}Style`] = 'solid';
  }
  Object.assign(style, sidesOf(own));

  for (const name of ADDED) if (style[name] === undefined && said(given[name]) && given[name] !== starts[name]) style[name] = given[name];
  return { ...style, ...turned(given) };
}

export const turned = ({ rotate, scale }) => ({
  ...(parseFloat(rotate) && { rotate: `${parseFloat(rotate)}deg` }),
  ...(said(scale) && Number(scale) !== 1 && { scale: Number(scale) })
});
