// Fonts that phones and computers already have, each with the kind to fall back on.
const FONTS = {
  Arial: 'Arial, sans-serif', Helvetica: 'Helvetica, Arial, sans-serif', Verdana: 'Verdana, sans-serif', Tahoma: 'Tahoma, sans-serif',
  'Trebuchet MS': 'Trebuchet MS, sans-serif', 'Arial Black': 'Arial Black, sans-serif', Impact: 'Impact, sans-serif', Georgia: 'Georgia, serif',
  'Times New Roman': 'Times New Roman, serif', Palatino: 'Palatino, serif', Garamond: 'Garamond, serif', 'Courier New': 'Courier New, monospace',
  'Brush Script': 'Brush Script MT, cursive'
};
const nameOf = (font) => String(font || '').split(',')[0].replace(/["']/g, '').trim();
const known = (font) => Object.entries(FONTS).find(([label, value]) => [label, nameOf(value)].includes(nameOf(font)));

export const fontOptions = Object.entries(FONTS).map(([label, value]) => ({ value, label }));

// A page can hold just "Arial", or a font that isn't on the list.
export function fontNow(saved) {
  if (!nameOf(saved) || /^(inherit|initial)$/.test(nameOf(saved))) return undefined;
  return known(saved)?.[1] || nameOf(saved);
}
