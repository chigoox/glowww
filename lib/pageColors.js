import { channels } from './readable';

function* colorsIn(props, starts) {
  for (const [name, value] of Object.entries(props || {})) {
    if (value && typeof value === 'object' && !Array.isArray(value)) yield* colorsIn(value, starts?.[name]);
    else if (/color$/i.test(name) && typeof value === 'string' && value !== starts?.[name]) yield value;
  }
}

function hex(color) {
  const rgb = channels(color);
  if (rgb?.length !== 3 || rgb.some(Number.isNaN)) return null;
  return `#${rgb.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

// The colors a page uses, the most used first, so a new block can match the rest.
// `startsAs` gives what a new block of a kind looks like: those colors were nobody's choice.
export function colorsOf(nodes, startsAs = () => {}) {
  const used = new Map();
  for (const { data } of Object.values(nodes)) {
    const own = new Set([...colorsIn(data.props, startsAs(data.name))].map(hex).filter(Boolean));
    for (const color of own) used.set(color, (used.get(color) || 0) + 1);
  }
  return [...used].sort(([, a], [, b]) => b - a).slice(0, 12).map(([color]) => color);
}
