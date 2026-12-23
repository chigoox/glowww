// Changes to a whole page at once: its colors, the order of its sections, its words. Works on a
// page as it is saved, and leaves the one it was given alone.
import { blockName } from './blockWords';
import { channels, contrast, legible, mix, wordsOn } from './readable';

/* What is on the page */

const kindOf = ({ type }) => type?.resolvedName || type;
const childrenOf = ({ nodes, linkedNodes }) => [...(nodes || []), ...Object.values(linkedNodes || {})];
const under = (page, id) => (page[id] ? [id, ...childrenOf(page[id]).flatMap((child) => under(page, child))] : []);
const nameOf = (block) => blockName({ name: kindOf(block), displayName: block.displayName, custom: block.custom });

// The sections, from top to bottom.
export const partsOf = (page) => (page.ROOT?.nodes || []).filter((id) => page[id])
  .map((id) => ({ id, name: nameOf(page[id]), kinds: new Set(under(page, id).map((inside) => kindOf(page[inside]))) }));

/* Colors */

const COLOR = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3})\b|rgba?\([^)]+\)/gi;
const isColor = (value) => typeof value === 'string' && value.trim().match(COLOR)?.[0] === value.trim() && channels(value.trim())?.length === 3;
const alphaOf = (color) => {
  if (/^#[\da-f]{8}$/i.test(color)) return parseInt(color.slice(7), 16) / 255;
  const [, , , alpha = 1] = /^rgba?\(([^)]+)\)$/i.exec(color)?.[1].split(/[\s,/]+/) || [];
  return Number(alpha);
};
const isSolid = (value) => isColor(value) && alphaOf(value) >= 0.5;
const strength = (color) => { const rgb = channels(color); return Math.max(...rgb) - Math.min(...rgb); };
const hasHue = (color) => strength(color) > 40;
const isVivid = (color) => strength(color) > 90;
const isLight = (color) => contrast(color, '#000000') > contrast(color, '#ffffff');

const toHsl = (color) => {
  const [r, g, b] = channels(color).map((channel) => channel / 255);
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [l, spread] = [(most + least) / 2, most - least];
  if (!spread) return [0, 0, l];
  const h = most === r ? ((g - b) / spread) % 6 : most === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  return [(h * 60 + 360) % 360, spread / (1 - Math.abs(2 * l - 1)), l];
};
// Written the way `like` was, see-through or not.
const fromHsl = ([h, s, l], like) => {
  const part = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  const rgb = [part(0), part(8), part(4)];
  const alpha = alphaOf(like);
  return alpha < 1 ? `rgba(${rgb.join(', ')}, ${alpha})` : `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
};

// White becomes nearly black and the other way round. Going there and back gives the same color.
const DARKEST = 0.08;
const turned = (color, dark, most = 0.45) => {
  const [h, s, l] = toHsl(color);
  // Next to white, a tint too faint to notice counts as a strong one. In the dark it would show.
  return fromHsl([h, strength(color) < 10 ? 0 : Math.min(s, most), Math.min(1, Math.max(0, dark ? DARKEST + (1 - l) * 0.9 : 1 - (l - DARKEST) / 0.9))], color);
};

const COLORED = /color|background|border|shadow|gradient/i;
const SURFACES = ['backgroundColor', 'background'];
// Settings that fill a button, by the block they belong to.
const FILLS = { Button: ['backgroundColor'], NavBar: ['ctaButton.color'], Form: ['submitButtonColor'], Booking: ['buttonColor'], ShopFlexBox: ['buttonBackgroundColor'] };
const onPicture = (props) => /url\(|^https?:|^\//.test(props.backgroundImage || '');

// Goes through every color on the page. `paint.surface` and `paint.fill` say what an area and a
// button become, and `paint.mark` everything on top: words, lines and shadows.
function repaint(page, paint) {
  const after = { ...page };
  const visit = (id, around) => {
    const block = page[id];
    if (!block) return;
    if (paint.leave?.(page, id)) return;
    const fills = FILLS[kindOf(block)] || [];
    let inside = around;

    const painted = (given, path, ground) => {
      let here = ground;
      const swapped = {};
      const next = { ...given };
      const surface = SURFACES.find((key) => isSolid(given[key]) && !fills.includes([...path, key].join('.')));
      const fill = Object.keys(given).find((key) => fills.includes([...path, key].join('.')) && isSolid(given[key]));
      if (surface) {
        next[surface] = paint.surface(given[surface], ground);
        swapped[given[surface]] = next[surface];
        here = { was: given[surface], is: next[surface] };
      }
      if (fill) {
        next[fill] = paint.fill(given[fill], here);
        swapped[given[fill]] = next[fill];
        if (SURFACES.includes(fill)) here = { was: given[fill], is: next[fill] };
      }
      if (!path.length && onPicture(given)) here = { was: null, is: null };
      if (!path.length) inside = here;
      for (const [key, value] of Object.entries(given)) {
        if (key === surface || key === fill) continue;
        if (value && typeof value === 'object' && !Array.isArray(value)) next[key] = painted(value, [...path, key], here);
        else if (typeof value === 'string' && COLORED.test([...path.slice(-1), key].join('.')) && !value.includes('url(')) {
          const read = /^color$|[a-z]Color$/.test(key) && !/border|shadow|background|bg/i.test(key);
          next[key] = value.replace(COLOR, (color) => {
            if (channels(color)?.length !== 3 || !here.is) return color;
            if (!read && swapped[color]) return swapped[color];
            return paint.mark(color, here, read);
          });
        }
      }
      return next;
    };

    const props = painted(block.props || {}, [], around);
    if (JSON.stringify(props) !== JSON.stringify(block.props)) after[id] = { ...block, props };
    for (const child of childrenOf(block)) visit(child, inside);
  };
  visit('ROOT', { was: '#ffffff', is: '#ffffff' });
  return after;
}

const changed = (one, other) => Object.keys(one).some((id) => one[id] !== other[id]);

// A form in a light box of its own, so what people type can be read whatever the page looks like.
const holdsForm = (page, id) => {
  const { props = {}, nodes = [], parent } = page[id];
  return isSolid(props.backgroundColor) && isLight(props.backgroundColor)
    && (kindOf(page[id]) === 'Form' || (parent !== 'ROOT' && nodes.some((child) => page[child] && kindOf(page[child]) === 'Form')));
};

function theme(page, { to }) {
  const dark = to === 'dark';
  const flips = (color) => isLight(color) === dark && (dark || !isVivid(color));
  // A bright area that goes dark lends its color to what is on it, so the page keeps its character.
  const lent = ({ was, is }) => (dark && was !== is && isVivid(was) ? was : null);
  const onIt = (color, ground) => (hasHue(color) ? color : lent(ground) || turned(color, isLight(color)));
  const after = repaint(page, {
    leave: dark ? holdsForm : null,
    surface: (color) => (flips(color) ? (isVivid(color) ? fromHsl([toHsl(color)[0], 0.3, DARKEST], color) : turned(color, dark)) : color),
    fill: (color, ground) => {
      if (ground.was === ground.is || !ground.is) return color;
      const next = onIt(color, ground);
      return contrast(next, ground.is) < 1.5 ? mix(next, dark ? '#ffffff' : '#000000', 0.3) : next;
    },
    mark: (color, ground, read) => {
      if (ground.was === ground.is) return color;
      const lost = hasHue(color) && contrast(color, ground.is) < 3;
      const next = lost ? turned(color, isLight(color), 0.8) : onIt(color, ground);
      return read && alphaOf(color) === 1 ? legible(next, ground.is) : next;
    }
  });
  return changed(page, after) ? { page: after, done: `Made the page ${dark ? 'darker' : 'lighter'}.` } : { missed: `The page is already ${dark ? 'dark' : 'light'}.` };
}

function color(page, { to, only }) {
  const buttons = only === 'buttons';
  const [hue, strong] = toHsl(to);
  const rehued = (old) => {
    if (buttons || strength(old) < 5) return old;
    const [, s, l] = toHsl(old);
    return fromHsl([hue, Math.min(s, strong), l], old);
  };
  const after = repaint(page, {
    surface: rehued,
    fill: () => to,
    mark: (old, { was, is }, read) => {
      if (was !== is && is === to && read) return wordsOn(to);
      const next = rehued(old);
      return read && alphaOf(old) === 1 && (next !== old || was !== is) ? legible(next, is, Math.min(4.5, contrast(old, was))) : next;
    }
  });
  if (!changed(page, after)) return { missed: buttons ? 'The buttons are already that color.' : 'The page is already that color.' };
  return { page: after, done: buttons ? 'Changed the color of the buttons.' : 'Changed the page’s color.' };
}

/* Sections */

const FIXED = { NavBar: 'top', Top: 'top', 'Page end': 'bottom' };
const stays = (page, id) => FIXED[kindOf(page[id])] || FIXED[page[id].custom?.displayName];

function move(page, { part, to, of }) {
  const name = nameOf(page[part]);
  if (stays(page, part)) return { missed: `${name} stays where it is.` };
  const order = page.ROOT.nodes;
  const rest = order.filter((id) => id !== part);
  // The menu and the top of the page stay above everything, and its end below.
  let first = 0;
  while (first < rest.length && stays(page, rest[first]) === 'top') first += 1;
  let last = rest.length;
  while (last > first && stays(page, rest[last - 1]) === 'bottom') last -= 1;
  const from = order.indexOf(part);
  const wanted = { first, last, up: from - 1, down: from + 1, above: rest.indexOf(of), below: rest.indexOf(of) + 1 }[to];
  const at = Math.min(last, Math.max(first, wanted));
  if (at === from) return { missed: `${name} is already there.` };
  const nodes = [...rest.slice(0, at), part, ...rest.slice(at)];
  const above = nodes[at - 1];
  return { page: { ...page, ROOT: { ...page.ROOT, nodes } }, done: `Moved ${name} to ${above ? `just below ${nameOf(page[above])}` : 'the top'}.` };
}

function remove(page, { part }) {
  const gone = new Set(under(page, part));
  const after = Object.fromEntries(Object.entries(page).filter(([id]) => !gone.has(id)));
  after.ROOT = { ...page.ROOT, nodes: page.ROOT.nodes.filter((id) => id !== part) };
  return { page: after, done: `Removed ${nameOf(page[part])}.` };
}

/* Words */

// A Paragraph keeps its words as HTML, the others as they are read.
const asHtml = (words) => words.split(/\n+/).filter((line) => line.trim())
  .map((line) => `<p>${line.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`).join('');
const WORDED = { Text: ['text', String], Button: ['text', String], Link: ['text', String], Paragraph: ['content', asHtml] };

function reword(page, { block, to }) {
  const [key, written] = WORDED[kindOf(page[block])];
  return { page: { ...page, [block]: { ...page[block], props: { ...page[block].props, [key]: written(to.trim()) } } }, words: true };
}

/* All of them */

const PLACES = ['first', 'last', 'up', 'down', 'above', 'below'];
const isPart = (page, id) => Boolean(page.ROOT?.nodes?.includes(id) && page[id]);
const DOES = {
  theme: [theme, (page, { to }) => to === 'dark' || to === 'light'],
  color: [color, (page, { to }) => /^#[\da-f]{6}$/i.test(to)],
  move: [move, (page, { part, to, of }) => isPart(page, part) && PLACES.includes(to) && (!['above', 'below'].includes(to) || (isPart(page, of) && of !== part))],
  remove: [remove, (page, { part }) => isPart(page, part)],
  words: [reword, (page, { block, to }) => Boolean(page[block] && WORDED[kindOf(page[block])] && typeof to === 'string' && to.trim())]
};

// Makes each change in turn. `done` and `missed` say what happened, in the owner's words. A
// change that makes no sense for this page is left out, since some come from the AI.
export function applyChanges(page, changes) {
  const [done, missed] = [[], []];
  let [now, reworded] = [page, 0];
  for (const change of changes) {
    const [make, fits] = (Object.hasOwn(DOES, change?.do ?? '') && DOES[change.do]) || [];
    if (!make || !fits(now, change)) continue;
    const result = make(now, change);
    now = result.page || now;
    if (result.done) done.push(result.done);
    if (result.missed) missed.push(result.missed);
    if (result.words) reworded += 1;
  }
  if (reworded) done.push(`Changed the words in ${reworded} ${reworded === 1 ? 'place' : 'places'}.`);
  return { page: now, done, missed };
}
