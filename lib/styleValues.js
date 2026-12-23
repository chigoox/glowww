// What the Style panel reads from a block's saved settings, and what it saves back.
import { borderParts, four, said, sidesOf } from './blockSides';

const EDGES = ['Top', 'Right', 'Bottom', 'Left'];
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];
const forEach = (names, make) => Object.fromEntries(names.map(make));

/* Sizes */

export function size(value) {
  const [, amount, unit = 'px'] = String(value ?? '').trim().match(/^(-?\d*\.?\d+)(px|%|vh|vw|rem|em)?$/) || [];
  if (amount === undefined) return { amount: null, unit: 'auto' };
  return /em$/.test(unit) ? { amount: Number(amount) * 16, unit: 'px' } : { amount: Number(amount), unit };
}
export const sizeText = (amount, unit) => (unit === 'auto' || amount === null || amount === undefined ? 'auto' : `${amount}${unit}`);

// A width or height, with the block's own limits moved out of the way when they would stop it.
export function setSize(props, side, amount, unit) {
  const changed = { [side]: sizeText(amount, unit) };
  if (unit !== 'px' || amount === null) return changed;
  const Side = side === 'width' ? 'Width' : 'Height';
  const [least, most] = ['min', 'max'].map((limit) => size(props[limit + Side]));
  if (least.unit === 'px' && amount < least.amount) changed[`min${Side}`] = `${amount}px`;
  if (most.unit === 'px' && amount > most.amount) changed[`max${Side}`] = `${amount}px`;
  return changed;
}

// The size a block has on screen, in another unit.
export function inUnit(unit, { block, around, screen }) {
  if (unit === 'auto') return null;
  const whole = { '%': around, vh: screen, vw: screen }[unit];
  if (whole === undefined) return Math.round(block);
  return whole ? Math.round((block / whole) * 100) : 100;
}

/* Space and corners */

const pixels = (value) => {
  if (!said(value) || value === 'none') return 0;
  const { amount, unit } = size(value);
  return unit === 'px' ? amount : null;
};
const allFour = (props, name) => four(sidesOf(props)[name] ?? 0).map(pixels);

export const sidesNow = (props, name) => allFour(props, name);
export const setSides = (name, amount, side) => forEach(side ? [side] : EDGES, (edge) => [`${name}${edge}`, `${amount}px`]);
export const cornersNow = (props) => allFour(props, 'borderRadius');
export const setCorners = (amount, corner) => forEach(corner ? [corner] : CORNERS, (at) => [`border${at}Radius`, `${amount}px`]);

// 0 between rows and between columns means nobody set them: see ownGap in boxLayout.js.
export const gapNow = ({ gap, rowGap }) => pixels(rowGap || gap);
export const setGap = (props, amount) => ({ gap: `${amount}px`, ...((said(props.rowGap) || said(props.columnGap)) && { rowGap: 0, columnGap: 0 }) });

/* The border */

const isLine = (line) => said(line) && line !== 'none';
const isColor = (color) => said(color) && !/^(transparent|currentcolor)$/i.test(color);

// A border can be saved for each part of each side, for a whole side, or for the block.
function edgeNow(props, edge) {
  const own = [props[`border${edge}`], props.border].find(isLine);
  const { borderWidth, borderStyle, borderColor } = own ? borderParts(own) : props;
  const part = (name, otherwise) => (said(props[`border${edge}${name}`]) ? props[`border${edge}${name}`] : otherwise);
  return { width: pixels(part('Width', borderWidth)) || 0, line: part('Style', borderStyle), color: part('Color', borderColor) };
}

export function borderNow(props) {
  const edges = EDGES.map((edge) => edgeNow(props, edge));
  const first = [...edges.filter(({ width }) => width), ...edges];
  return {
    widths: edges.map(({ width }) => width),
    line: first.map(({ line }) => line).find(isLine) || 'solid',
    color: first.map(({ color }) => color).find(isColor) || ''
  };
}

export function setBorder(props, { width, side, line, color }) {
  const changed = {};
  for (const edge of side ? [side] : EDGES) {
    if (width !== undefined) {
      const now = edgeNow(props, edge);
      changed[`border${edge}Width`] = `${width}px`;
      changed[`border${edge}Style`] = isLine(now.line) ? now.line : 'solid';
      changed[`border${edge}Color`] = isColor(now.color) ? now.color : borderNow(props).color || '#000000';
    }
    if (line !== undefined) changed[`border${edge}Style`] = line;
    if (color !== undefined) changed[`border${edge}Color`] = color;
  }
  return changed;
}

/* How the blocks inside a box are arranged */

const isPlain = ({ display }) => !/flex|grid/.test(display || '');
const DOWN = { display: 'flex', flexDirection: 'column' };

export function stacked(props) {
  if (/grid/.test(props.display || '')) return 'grid';
  return isPlain(props) || /^column/.test(props.flexDirection || '') ? 'down' : 'across';
}

// Which setting moves things left and right, and which up and down.
const AXES = {
  across: { across: 'justifyContent', down: 'alignItems' },
  down: { across: 'alignItems', down: 'justifyContent' },
  grid: { across: 'justifyItems', down: 'alignItems' }
};
// Spreading things out and filling the space each work one way only.
const fits = (setting, value) => {
  if (setting === 'justifyContent') return value === 'stretch' ? 'flex-start' : value;
  return /^space-/.test(value) ? 'stretch' : value;
};

export function alignment(props) {
  if (isPlain(props)) return { across: 'stretch', down: 'flex-start' };
  const { across, down } = AXES[stacked(props)];
  const now = (setting) => props[setting] || (setting === 'justifyContent' ? 'flex-start' : 'stretch');
  return { across: now(across), down: now(down) };
}

export function aligned(props, { stack, across, down, ...others }) {
  const changed = {};
  if (stack === 'grid') Object.assign(changed, { display: 'grid' }, !said(props.gridTemplateColumns) && setColumns(2));
  else if (stack) Object.assign(changed, DOWN, stack === 'across' && { flexDirection: 'row' });
  else if (isPlain(props)) Object.assign(changed, DOWN);

  const axes = AXES[stacked({ ...props, ...changed })];
  const kept = stack && !isPlain(props) ? alignment(props) : {};
  for (const [way, value] of Object.entries({ ...kept, ...(across && { across }), ...(down && { down }) })) changed[axes[way]] = fits(axes[way], value);
  return { ...changed, ...others };
}

export function columnsOf({ gridTemplateColumns }) {
  if (!said(gridTemplateColumns) || gridTemplateColumns === 'none') return 1;
  const repeated = gridTemplateColumns.match(/^\s*repeat\(\s*([\w-]+)/)?.[1];
  if (repeated) return Number(repeated) || null;
  return gridTemplateColumns.trim().split(/\s+(?![^(]*\))/).length;
}
export const setColumns = (count) => ({ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` });

/* The background picture */

export const pictureOf = ({ backgroundImage }) => String(backgroundImage || '').match(/^\s*url\((['"]?)(.*)\1\)\s*$/)?.[2].replace(/\\(["\\])/g, '$1') || '';
export const setPicture = (address) => (address
  ? { backgroundImage: `url("${address.replace(/["\\]/g, '\\$&')}")`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }
  : { backgroundImage: '' });

/* Place */

export const setPlace = (position) => (position === 'absolute' ? { position } : { position, left: '', top: position === 'sticky' ? 0 : '', right: '', bottom: '' });

// "Our Prices!" becomes our-prices, for links to #our-prices. A dash at the end stays, so the next word can be typed.
export const linkName = (typed) => typed.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/[\s-]+/g, '-').replace(/^-/, '');

/* Several blocks at once, and looks with a name */

export function shared(blocks, read) {
  const [first, ...rest] = blocks.map(read);
  return rest.every((value) => JSON.stringify(value) === JSON.stringify(first)) ? first : undefined;
}

const plainly = (value) => (said(value) ? String(value).replace(/\s+/g, '').toLowerCase() : 'none');
export const drawnAs = (looks, value) => Object.keys(looks).find((name) => plainly(looks[name]) === plainly(value)) || 'own';
