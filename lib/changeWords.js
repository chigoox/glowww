// Reads what an owner types about their page, such as "make it darker, put booking first", without
// any AI. A phrase counts only when every word in it is understood. Anything else is handed back,
// because a wrong guess costs more than asking again.
import { mix } from './readable';
import { partsOf } from './pageChanges';
import { aboutPage } from './pageRequest';

/* The words it knows */

const list = (words) => new Set(words.split(' '));
const COMMANDS = 'make|turn|change|set|use|put|move|bring|place|shift|push|remove|delete|take|get|drop|hide|lose|add|give|show|write|swap';
const FILLER = list(`please can could would you i id im like want need to the a an my our this that it its is be of in on at for with into and just now also right
  make turn change set use put move bring place shift push get have let lets go give show bit little lot much more very really whole entire all page site website section sections part block blocks look looks feel color colour colors colours`.replace(/\s+/g, ' '));
const MODE = list('mode theme background');
const DARK = list('dark darker darken darkest night black');
const LIGHT = list('light lighter lighten lightest bright brighter brighten day white');
const REMOVE = list('remove delete drop hide lose');
const PLACES = {
  first: 'first top start beginning', last: 'last bottom end', up: 'up higher', down: 'down lower', above: 'above before ahead', below: 'below under underneath beneath after'
};
const PLACE = new Map(Object.entries(PLACES).flatMap(([place, words]) => words.split(' ').map((word) => [word, place])));
const COLORS = {
  red: '#c81e1e', crimson: '#dc143c', maroon: '#7a1420', burgundy: '#6d1a2d', orange: '#d9540b', gold: '#c9a227', yellow: '#ffd21f', green: '#1f7a4d', olive: '#5b6b1f', lime: '#b8f04a',
  teal: '#0f6b5c', turquoise: '#14a3a3', blue: '#1d4ed8', navy: '#16305a', purple: '#6b3fa0', violet: '#6b3fa0', lavender: '#b9a3e3', pink: '#e0438a', magenta: '#c4168c', brown: '#6b4226',
  beige: '#d8c3a5', tan: '#c8a97e', cream: '#f3ead7', grey: '#5f6368', gray: '#5f6368', silver: '#c0c4c8', black: '#000000', white: '#ffffff'
};

// What people call a section, by the name a built page gives it or by a block inside it.
const PRICED = ['services', 'service list', 'price list', 'prices', 'pricing'];
const CALLED = {
  Services: PRICED,
  Prices: PRICED,
  About: ['about', 'about us', 'about me', 'bio', 'story'],
  Photos: ['photos', 'pictures', 'images', 'gallery', 'pics'],
  'Hours and address': ['hours', 'opening hours', 'opening times', 'address', 'location'],
  Address: ['address', 'location'],
  Contact: ['contact', 'contact form', 'contact details', 'contact us'],
  Menu: ['menu', 'navigation', 'nav'],
  Top: ['header', 'banner', 'hero', 'top section', 'top part'],
  'Page end': ['footer']
};
const HOLDS = { Booking: ['booking', 'bookings', 'booking list', 'appointments'], NavBar: CALLED.Menu, Form: ['form'], Carousel: ['slideshow'], Video: ['video'] };

const tokens = (words) => words.toLowerCase().replace(/['’]/g, '').match(/#[\da-f]{3,8}\b|[\p{L}\d]+/gu) || [];

// Every name each section answers to. The first section to claim a name keeps it.
function sectionNames(page) {
  const names = new Map();
  const claim = (words, id) => { const name = tokens(words).join(' '); if (name && !PLACE.has(name) && !names.has(name)) names.set(name, id); };
  const parts = partsOf(page);
  for (const { id, name } of parts) claim(name, id);
  for (const { id, kinds } of parts) for (const [kind, called] of Object.entries(HOLDS)) if (kinds.has(kind)) called.forEach((name) => claim(name, id));
  for (const { id, name } of parts) (CALLED[name] || []).forEach((other) => claim(other, id));
  // Prices are what people book, when there is no booking list of its own.
  for (const { id, name } of parts) if (CALLED[name] === PRICED) HOLDS.Booking.forEach((other) => claim(other, id));
  return [...names].sort(([one], [other]) => other.length - one.length);
}

/* One phrase */

const asHex = (color) => (color.length === 4 ? `#${[...color.slice(1)].map((digit) => digit + digit).join('')}` : color);
const isHex = (word) => /^#(?:[\da-f]{3}|[\da-f]{6})$/.test(word);

function colorIn(words, buttons) {
  const at = words.findIndex((word) => isHex(word) || (Object.hasOwn(COLORS, word) && (buttons || !(DARK.has(word) || LIGHT.has(word)))));
  if (at < 0) return null;
  const plain = isHex(words[at]) ? asHex(words[at]) : COLORS[words[at]];
  const shade = { dark: ['#000000', 0.4], deep: ['#000000', 0.4], light: ['#ffffff', 0.5], pale: ['#ffffff', 0.6], bright: null }[words[at - 1]];
  const shaded = ['dark', 'deep', 'light', 'pale', 'bright'].includes(words[at - 1]);
  return { to: shade ? mix(plain, ...shade) : plain, rest: words.filter((_, place) => place !== at && !(shaded && place === at - 1)) };
}

function readPhrase(phrase, names, before) {
  let text = ` ${tokens(phrase).join(' ')} `.replace(/ not (so|as|too) /g, ' less ').replace(/ get rid of /g, ' remove ');
  if (/ take /.test(text) && / (out|off|away) /.test(text)) text = text.replace(/ take /, ' remove ').replace(/ (out|off|away) /, ' ');
  names.forEach(([name], at) => { text = text.replaceAll(` ${name} `, ` §${at} `); });
  const words = text.trim().split(' ');
  const parts = words.filter((word) => word.startsWith('§')).map((word) => names[Number(word.slice(1))][1]);
  const known = (rest, ...sets) => rest.every((word) => word.startsWith('§') || FILLER.has(word) || sets.some((set) => set.has(word)));

  if (!parts.length) {
    const buttons = words.some((word) => word === 'button' || word === 'buttons');
    const found = colorIn(words, buttons);
    if (found) return known(found.rest, list('button buttons')) ? [{ do: 'color', to: found.to, ...(buttons && { only: 'buttons' }) }] : null;
    const [dark, light] = [DARK, LIGHT].map((set) => words.some((word) => set.has(word)));
    const less = words.some((word) => word === 'less' || word === 'too');
    if (dark === light || !known(words, DARK, LIGHT, MODE, list('less too'))) return null;
    return [{ do: 'theme', to: dark !== less ? 'dark' : 'light' }];
  }

  const bare = words.every((word) => word.startsWith('§') || word === 'the' || word === 'and' || word === 'section');
  if (words.some((word) => REMOVE.has(word)) || (bare && before?.[0].do === 'remove')) {
    return known(words, REMOVE) ? [...new Set(parts)].map((part) => ({ do: 'remove', part })) : null;
  }

  if (!known(words, PLACE)) return null;
  let places = [...new Set(words.filter((word) => PLACE.has(word)).map((word) => PLACE.get(word)))];
  if (places.length > 1) places = places.filter((place) => place !== 'up' && place !== 'down');
  if (places.length !== 1) return null;
  const [to] = places;
  if (to !== 'above' && to !== 'below') return parts.length === 1 ? [{ do: 'move', part: parts[0], to }] : null;
  if (parts.length !== 2 || parts[0] === parts[1]) return null;
  // "above the prices": the section straight after the word is the one that stays put.
  const said = words.findIndex((word) => PLACE.get(word) === to);
  const [part, of] = said < words.findIndex((word) => word.startsWith('§')) ? [parts[1], parts[0]] : parts;
  return [{ do: 'move', part, to, of }];
}

/* The whole request */

const BETWEEN = new RegExp(`[,;!?\\n]+|\\.(?=\\s|$)|\\s+(?:and\\s+then|then|and|&)\\s+(?=(?:${COMMANDS})\\b)`, 'i');

export function readRequest(said, page) {
  const names = sectionNames(page);
  const [changes, unclear] = [[], []];
  let before = null;
  for (const phrase of said.split(BETWEEN).map((words) => words.trim()).filter(Boolean)) {
    const read = readPhrase(phrase, names, before);
    if (read) changes.push(...read);
    else unclear.push(phrase);
    before = read;
  }
  return { changes, unclear };
}

// Asking for a new block, which neither these words nor the AI can add.
const NEW_BLOCK = /^(please )?(add|insert|include) (an?|another|some|more|new|the)( [\w-]+){0,3}? (videos?|photos?|pictures?|images?|galler(y|ies)|slideshows?|carousels?|maps?|forms?|buttons?|menus?|links?|boxe?s?|blocks?|sections?|shops?|reviews?|testimonials?)$/i;
const FROM_THE_BAR = 'Typing can’t add new blocks yet. Pick one from the bar at the bottom.';

// The changes behind a request, and anything the owner should know. `ask` reaches the AI, for the
// phrases that aren't clear without it. Leave it out for a plan that doesn't have it. `left` is
// what nobody could work out.
export async function workOut(said, page, ask) {
  const { changes, unclear: unread } = readRequest(said, page);
  const unclear = unread.filter((phrase) => !NEW_BLOCK.test(phrase));
  const adding = unclear.length < unread.length ? [FROM_THE_BAR] : [];
  if (!unclear.length) return { changes, notes: adding };
  const left = unclear.join(', ');
  const lost = (why) => ({ notes: [...adding, `“${left}” wasn’t clear. ${why}`], left });
  if (!ask) return { changes, ...lost('The AI helper in Pro and Business understands more.'), plans: true };
  try {
    const { changes: more, unable } = await ask({ said: left, page: aboutPage(page) });
    if (!more.length && !unable) return { changes, ...lost('Try saying it another way.') };
    const written = more.some((change) => change.do === 'words') && 'AI wrote the new words. Check that they’re all true.';
    return { changes: [...changes, ...more], notes: [...adding, unable, written].filter(Boolean) };
  } catch (error) {
    return { changes, ...lost(error.message) };
  }
}
