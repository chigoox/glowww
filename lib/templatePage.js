const unwrap = (value) => (typeof value === 'string' ? JSON.parse(value) : value);

// The page a template holds: its parts, ready to become a page, or null when it
// can't be read. Some are kept as plain objects, most as text, and the editor used
// to turn that text into text a second time.
export function pageOf(jsonData) {
  try {
    const nodes = unwrap(unwrap(jsonData));
    return nodes?.ROOT ? nodes : null;
  } catch {
    return null;
  }
}

const WORDS = /text|title|label|content|heading|description|caption|placeholder|^alt$/i;
// Bold and the like sit inside a word; any other tag ends one.
const INSIDE_WORDS = /<\/?(a|b|em|i|mark|s|small|span|strong|sub|sup|u)(\s[^>]*)?>/gi;
export const plain = (html) => html.replace(INSIDE_WORDS, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export function* strings(value, key = '') {
  if (typeof value === 'string') yield [key, value];
  else if (value && typeof value === 'object') {
    for (const [name, inner] of Object.entries(value)) yield* strings(inner, Array.isArray(value) ? key : name);
  }
}

// What a visitor would read on it, in the order it was saved.
export function wordsOn(nodes) {
  const words = new Set();
  for (const node of Object.values(nodes)) {
    for (const [key, value] of strings(node?.props)) {
      if (WORDS.test(key) && plain(value) && !/^(https?:|#|var\()/.test(value)) words.add(plain(value));
    }
  }
  return [...words];
}
