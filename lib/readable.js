// Whether white or near-black words read better on a color somebody picked.
const WHITE = '#ffffff';
const INK = '#171717';

export function channels(color) {
  const hex = /^#([\da-f]{3}|[\da-f]{6})(?:[\da-f]{1,2})?$/i.exec(color)?.[1];
  if (hex) return (hex.length === 3 ? [...hex].map((digit) => digit + digit) : hex.match(/../g)).map((pair) => parseInt(pair, 16));
  return /^rgba?\(([^)]+)\)$/i.exec(color)?.[1].split(/[\s,/]+/).slice(0, 3).map(Number);
}

const readable = (color) => {
  const rgb = channels(String(color ?? '').trim());
  return rgb?.length === 3 && !rgb.some(Number.isNaN) ? rgb : null;
};

// How bright a color looks, from 0 for black to 1 for white.
function brightness(color) {
  const rgb = readable(color);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((channel) => channel / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// 1 when two colors look the same, up to 21 for black on white. Words need 4.5, or 3 when they are large.
export function contrast(one, other) {
  const [dark, light] = [brightness(one), brightness(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

// `color` with `some` of `other` in it, from 0 for none to 1 for all.
export function mix(color, other, some) {
  const [from, to] = [readable(color), readable(other)];
  return `#${from.map((channel, i) => Math.round(channel + (to[i] - channel) * some).toString(16).padStart(2, '0')).join('')}`;
}

// The nearest color to this one that can be read on what is behind it.
export function legible(color, behind, least = 4.5) {
  if (contrast(color, behind) >= least) return color;
  const towards = contrast('#000000', behind) > contrast('#ffffff', behind) ? '#000000' : '#ffffff';
  let some = 0;
  while (some < 1 && contrast(mix(color, towards, some), behind) < least) some += 0.05;
  return mix(color, towards, Math.min(some, 1));
}

// White wins until it falls under 3 to 1, the least that large words need.
export function wordsOn(color) {
  const bright = brightness(color);
  return bright === null || 1.05 / (bright + 0.05) >= 3 ? WHITE : INK;
}
