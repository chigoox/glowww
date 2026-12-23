// Whether white or near-black words read better on a color somebody picked.
const WHITE = '#ffffff';
const INK = '#171717';

export function channels(color) {
  const hex = /^#([\da-f]{3}|[\da-f]{6})(?:[\da-f]{1,2})?$/i.exec(color)?.[1];
  if (hex) return (hex.length === 3 ? [...hex].map((digit) => digit + digit) : hex.match(/../g)).map((pair) => parseInt(pair, 16));
  return /^rgba?\(([^)]+)\)$/i.exec(color)?.[1].split(/[\s,/]+/).slice(0, 3).map(Number);
}

// White wins until it falls under 3 to 1, the least that large words need.
export function wordsOn(color) {
  const rgb = channels(String(color ?? '').trim());
  if (!rgb || rgb.length < 3 || rgb.some(Number.isNaN)) return WHITE;
  const [r, g, b] = rgb.map((channel) => channel / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 3 ? WHITE : INK;
}
