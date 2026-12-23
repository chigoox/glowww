import { ownGap } from './boxLayout';
import { normalizeUnit as unit } from './units';

// Turns a block's settings into CSS. The editor and published pages both draw with this, so
// a page can't look one way to its owner and another to visitors.

const EDGES = ['Top', 'Right', 'Bottom', 'Left'];
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];

const together = (values) => values.map(String).join(' ');
const unlessNone = (name) => (p) => (p[name] === 'none' ? undefined : p[name]);

// One side being set means the other three are none.
const space = (name) => (p) => {
  const sides = EDGES.map((edge) => p[name + edge]);
  return [...sides, p[`${name}X`], p[`${name}Y`]].some(Boolean) ? together(sides.map((side) => unit(side, name) || 0)) : unit(p[name], name);
};

// One side being set leaves the other three as the shared setting has them.
const sides = (name, each, isSet) => (p) => {
  const own = each.map((side) => p[side]);
  return own.some(isSet) ? together(own.map((side) => unit(side || p[name], name))) : unit(p[name], name);
};
const given = (value) => value !== undefined;

const RULES = {
  border: unlessNone('border'),
  boxShadow: unlessNone('boxShadow'),
  transform: unlessNone('transform'),
  filter: unlessNone('filter'),
  listStyleImage: unlessNone('listStyleImage')
};

// For the blocks that draw single sides themselves. The others leave them to panelLook.
export const SIDES = {
  margin: space('margin'),
  padding: space('padding'),
  borderWidth: sides('borderWidth', EDGES.map((edge) => `border${edge}Width`), given),
  borderStyle: sides('borderStyle', EDGES.map((edge) => `border${edge}Style`), Boolean),
  borderColor: sides('borderColor', EDGES.map((edge) => `border${edge}Color`), Boolean),
  borderRadius: sides('borderRadius', CORNERS.map((corner) => `border${corner}Radius`), given)
};

export const BOX_RULES = {
  ...SIDES,
  rowGap: (p) => unit(ownGap(p.rowGap), 'gap'),
  columnGap: (p) => unit(ownGap(p.columnGap), 'gap'),
  backgroundColor: (p) => (p.backgroundColor !== 'white' ? p.backgroundColor : p.background)
};

// `names` are the CSS settings a block draws, in order: a later one can undo an earlier one,
// as `border` does with `borderWidth`. `own` holds the block's own rules for some of them.
export function styleOf(p, names, own = {}) {
  const style = {};
  for (const name of names) {
    const rule = own[name] || RULES[name];
    const value = rule ? rule(p) : unit(p[name], name);
    if (value !== undefined && value !== null && value !== '') style[name] = value;
  }
  return style;
}

// A setting nobody chose keeps the value the block starts with.
export function filledIn(starts, chosen) {
  const props = { ...starts };
  for (const [name, value] of Object.entries(chosen)) if (value !== undefined) props[name] = value;
  return props;
}
