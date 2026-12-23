// The first few are sent with the page (app/fonts). Phones and computers already have
// the rest. Each comes with what to fall back on.
const FONTS = {
  Figtree: 'Figtree, Helvetica, Arial, sans-serif', Archivo: 'Archivo, Helvetica, Arial, sans-serif', 'Big Shoulders': 'Big Shoulders, Impact, sans-serif',
  'Bodoni Moda': 'Bodoni Moda, Georgia, serif', 'Grenze Gotisch': 'Grenze Gotisch, Georgia, serif',
  Arial: 'Arial, sans-serif', Helvetica: 'Helvetica, Arial, sans-serif', Verdana: 'Verdana, sans-serif', Tahoma: 'Tahoma, sans-serif',
  'Trebuchet MS': 'Trebuchet MS, sans-serif', 'Arial Black': 'Arial Black, sans-serif', Impact: 'Impact, sans-serif', Georgia: 'Georgia, serif',
  'Times New Roman': 'Times New Roman, serif', Palatino: 'Palatino, serif', Garamond: 'Garamond, serif', 'Courier New': 'Courier New, monospace',
  'Brush Script': 'Brush Script MT, cursive'
};
const nameOf = (font) => String(font || '').split(',')[0].replace(/["']/g, '').trim();
const known = (font) => Object.entries(FONTS).find(([label, value]) => [label, nameOf(value)].includes(nameOf(font)));

// Named so a made page and the Style panel write the same thing.
export const fontNamed = (label) => FONTS[label];
export const fontOptions = Object.entries(FONTS).map(([label, value]) => ({ value, label }));

// A page can hold just "Arial", or a font that isn't on the list.
export function fontNow(saved) {
  if (!nameOf(saved) || /^(inherit|initial)$/.test(nameOf(saved))) return undefined;
  return known(saved)?.[1] || nameOf(saved);
}
