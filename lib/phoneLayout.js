// Blocks can be put anywhere on a page, at a distance from its left edge that no
// phone is wide enough for. This gets a saved page ready to be shown: blocks go in
// the order people read them, which is also the order search engines and screen
// readers follow, and carry the marks that phone.css stacks them by.
// On a wide screen nothing moves.

const SAME_ROW = 24;
const PHONE = 640;
const NEARLY_A_PHONE = 240;
const BIG_WORDS = 40;
const HUGE_WORDS = 72;
// The longest word that fits across a phone at the size phone.css gives huge words.
const LONGEST_WORD = 8;
const LONGEST_NARROW_WORD = 12;
const nameOf = (node) => node?.type?.resolvedName;
const isPlaced = (node) => node?.props?.position === 'absolute';
// Percentages only need to sort among themselves, so any page height will do.
const distance = (given) => {
  const size = parseFloat(given);
  if (!Number.isFinite(size)) return 0;
  return String(given).trim().endsWith('%') ? size * 10 : size;
};

function readingOrder(ids, nodes) {
  const placed = ids.filter((id) => isPlaced(nodes[id])).map((id) => ({ id, top: distance(nodes[id].props.top), left: distance(nodes[id].props.left) }))
    .sort((a, b) => a.top - b.top);
  let start = -Infinity;
  let row = 0;
  for (const spot of placed) {
    if (spot.top - start > SAME_ROW) {
      start = spot.top;
      row += 1;
    }
    spot.row = row;
  }
  placed.sort((a, b) => a.row - b.row || a.left - b.left || a.top - b.top);
  return ids.map((id) => (isPlaced(nodes[id]) ? placed.shift().id : id));
}

// The browser paints later blocks over earlier ones, so a new order needs the old layers written down.
function keepLayers(ids, nodes) {
  const height = (id) => (nameOf(nodes[id]) === 'NavBar' ? Infinity : Number(nodes[id].props.zIndex) || 0);
  ids.filter((id) => nodes[id]?.props).map((id, index) => ({ id, index, height: height(id) }))
    .sort((a, b) => (a.height === b.height ? a.index - b.index : a.height - b.height))
    .forEach(({ id }, layer) => { nodes[id].props.zIndex = layer + 1; });
}

// How many pixels a size comes to, when it doesn't depend on anything around it.
function pixels(size) {
  const [, number, unit = 'px'] = String(size ?? '').trim().match(/^([\d.]+)(px|r?em)?$/) || [];
  return number ? Number(number) * (unit === 'px' ? 1 : 16) : null;
}

// Whether a block goes edge to edge on a phone, fills it but for the margins, or keeps its own width.
function widthMark({ width, maxWidth }) {
  const share = String(width).trim().endsWith('%') ? parseFloat(width) : 0;
  const held = pixels(maxWidth) !== null && pixels(maxWidth) < PHONE;
  if (share >= 95 && !held) return 'site-placed-edge';
  return share || pixels(width) >= NEARLY_A_PHONE ? 'site-placed-share' : null;
}

// Large words lose their point at 40px, so short ones may stay larger.
function sizeMark({ fontSize, fontFamily, text }) {
  const size = pixels(fontSize);
  if (!(size > BIG_WORDS)) return null;
  const longest = Math.max(...String(text ?? '').split(/\s+/).map((word) => word.length));
  const fits = longest > 0 && longest <= (/^["']?(big shoulders|impact)/i.test(fontFamily) ? LONGEST_NARROW_WORD : LONGEST_WORD);
  return size > HUGE_WORDS && fits ? 'site-huge-words' : 'site-big-words';
}

function marksFor(node, nodes) {
  const { flexDirection = 'row', height, transform } = node.props;
  const inside = node.nodes.map((id) => nodes[id]).filter(Boolean);
  const name = nameOf(node);
  const holdsPlaced = inside.some(isPlaced);
  const several = inside.length > 1;
  return [
    ...(isPlaced(node) ? ['site-placed', widthMark(node.props), name === 'Image' && 'site-placed-picture', name === 'NavBar' && 'site-placed-flush', String(transform).includes('translate') && 'site-placed-nudged'] : []),
    (holdsPlaced || (inside.length > 0 && height && height !== 'auto')) && 'site-grows',
    holdsPlaced && inside.every(isPlaced) && 'site-stack',
    name === 'FlexBox' && several && !String(flexDirection).startsWith('column') && 'site-row',
    name === 'GridBox' && several && 'site-grid',
    name === 'GridBox' && several && inside.every((block) => nameOf(block) === 'Image') && 'site-grid-pictures',
    sizeMark(node.props)
  ].filter(Boolean);
}

export function phoneReady(saved) {
  const nodes = Object.fromEntries(Object.entries(saved).map(([id, node]) => [id, { ...node, props: { ...node.props }, nodes: [...(node.nodes || [])] }]));
  for (const node of Object.values(nodes)) {
    const read = readingOrder(node.nodes, nodes);
    if (read.some((id, n) => id !== node.nodes[n])) keepLayers(node.nodes, nodes);
    node.nodes = read;
  }
  for (const [id, node] of Object.entries(nodes)) {
    const marks = [id !== 'ROOT' && 'site-block', ...marksFor(node, nodes)].filter(Boolean);
    if (marks.length) node.props.className = [node.props.className, ...marks].filter(Boolean).join(' ');
  }
  return nodes;
}
