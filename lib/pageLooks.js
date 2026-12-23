// The looks a page can start in, and the work people do. A look is more than colors:
// each one also lays the page out its own way (see pageBuilder.js).
import { fontNamed } from './fonts';
import { contrast, legible, mix } from './readable';

const WHITE = '#ffffff';
const INK = '#171717';
const either = (behind) => (contrast(WHITE, behind) >= 4.5 ? WHITE : INK);

// What goes on one background: words, quieter words, words that stand out, and lines.
const on = (behind, words, strong = words) => {
  const plain = legible(words, behind, 7);
  return { behind, words: plain, soft: legible(mix(plain, behind, 0.25), behind), strong: legible(strong, behind), line: mix(plain, behind, 0.75) };
};
const button = (behind) => ({ behind, words: either(behind) });
// A button has to stand out from what is behind it, whatever color its owner picked.
const pressable = (color, instead, behind) => button(contrast(color, behind) >= 1.6 ? color : instead);

export const LOOKS = {
  sign: {
    label: 'Shop sign', about: 'Big painted letters and a striped pole', color: '#16305a', colors: ['#16305a', '#1d4d3a', '#7a1420', '#1c1c1c'],
    title: { fontFamily: fontNamed('Big Shoulders'), fontWeight: '900', lineHeight: 0.88, most: 210, wide: 0.46 },
    heading: { fontFamily: fontNamed('Big Shoulders'), fontWeight: '800', fontSize: '60px', lineHeight: 1 },
    top: 'banner', prices: { as: 'list', size: 32, rule: '3px solid' }, corners: '0', order: ['prices', 'photos', 'about', 'visit', 'contact'], pole: true,
    paint(main) {
      const bone = '#f4f7f5';
      return { top: on(main, bone), plain: on(bone, main), band: on(main, bone), prices: on(bone, main, '#c8102e'), button: pressable('#c8102e', WHITE, main), onPlain: button('#c8102e'), pole: ['#c8102e', WHITE, main, WHITE] };
    }
  },
  studio: {
    label: 'Studio', about: 'Fine lettering beside a tall photo', color: '#3c1a35', colors: ['#3c1a35', '#24424a', '#6b2f2a', '#2f3a24'],
    title: { fontFamily: fontNamed('Bodoni Moda'), fontWeight: '500', lineHeight: 1.02, most: 92, wide: 0.52 },
    heading: { fontFamily: fontNamed('Bodoni Moda'), fontWeight: '500', fontSize: '44px', lineHeight: 1.1 },
    top: 'beside', prices: { as: 'list', aside: true, size: 21, rule: '1px solid' }, corners: '2px', order: ['photos', 'prices', 'about', 'visit', 'contact'],
    paint(main) {
      const pale = mix(main, WHITE, 0.9);
      const white = on(WHITE, main);
      return { top: on(pale, main), plain: white, band: on(pale, main), prices: white, button: pressable(main, INK, pale), onPlain: pressable(main, INK, WHITE) };
    }
  },
  poster: {
    label: 'Gym poster', about: 'Heavy black type on one loud color', color: '#ffd21f', colors: ['#ffd21f', '#ff5a1f', '#b8f04a', '#4ac7ff'],
    title: { fontFamily: fontNamed('Archivo'), fontWeight: '900', lineHeight: 0.92, letterSpacing: '-0.03em', most: 184, wide: 0.62 },
    heading: { fontFamily: fontNamed('Archivo'), fontWeight: '900', fontSize: '48px', lineHeight: 1, letterSpacing: '-0.02em' },
    top: 'poster', prices: { as: 'tiles', size: 24, rule: '8px solid' }, corners: '0', order: ['prices', 'about', 'photos', 'visit', 'contact'],
    paint(main) {
      const black = '#000000';
      const loud = on(main, either(main) === WHITE ? WHITE : black);
      return { top: loud, plain: on(WHITE, black), band: loud, prices: on(black, WHITE, main), button: pressable(black, WHITE, main), onPlain: button(black) };
    }
  },
  clean: {
    label: 'Clean', about: 'White space, one color, easy to read', color: '#0f6b5c', colors: ['#0f6b5c', '#2456c7', '#a8412b', '#5b4aa8'],
    title: { fontFamily: fontNamed('Figtree'), fontWeight: '700', lineHeight: 1.05, letterSpacing: '-0.025em', most: 76, wide: 0.54 },
    heading: { fontFamily: fontNamed('Figtree'), fontWeight: '700', fontSize: '34px', lineHeight: 1.15, letterSpacing: '-0.015em' },
    top: 'plain', prices: { as: 'list', panel: true, size: 19, rule: '1px solid' }, corners: '14px', order: ['prices', 'about', 'photos', 'visit', 'contact'],
    paint(main) {
      const white = on(WHITE, INK, main);
      return { top: white, plain: white, band: on(mix(main, WHITE, 0.92), INK, main), prices: white, button: pressable(main, INK, WHITE), onPlain: pressable(main, INK, WHITE) };
    }
  },
  ink: {
    label: 'Ink', about: 'Blackletter on black, photos first', color: '#dc143c', colors: ['#dc143c', '#c9a24a', '#3f8f7f', '#e8e2d6'],
    title: { fontFamily: fontNamed('Grenze Gotisch'), fontWeight: '600', lineHeight: 0.9, most: 220, wide: 0.42 },
    heading: { fontFamily: fontNamed('Grenze Gotisch'), fontWeight: '600', fontSize: '60px', lineHeight: 1 },
    top: 'centred', prices: { as: 'list', size: 22, rule: '2px dotted' }, corners: '0', order: ['photos', 'prices', 'about', 'visit', 'contact'],
    paint(main) {
      const black = '#000000';
      const bone = '#e8e2d6';
      const dark = on(black, bone, main);
      return { top: dark, plain: dark, band: on(pressable(main, bone, black).behind, either(pressable(main, bone, black).behind)), prices: dark, button: pressable(main, bone, black), onPlain: pressable(main, bone, black) };
    }
  }
};

// `place` is how a sentence names the business. `services` are only names to pick from:
// the prices are the owner's to say.
export const TRADES = [
  { id: 'barber', label: 'Barber', place: 'Barber shop', look: 'sign', services: ['Haircut', 'Skin fade', 'Beard trim', 'Hot towel shave', 'Kids’ cut'] },
  { id: 'hair', label: 'Hairstylist', place: 'Hair studio', look: 'studio', services: ['Cut and finish', 'Color', 'Highlights', 'Blow-dry', 'Silk press', 'Braids'] },
  { id: 'nails', label: 'Nail artist', place: 'Nail studio', look: 'studio', services: ['Manicure', 'Gel manicure', 'Full set', 'Infill', 'Pedicure'] },
  { id: 'lashes', label: 'Lash and brow artist', place: 'Lash and brow studio', look: 'studio', services: ['Classic lashes', 'Volume lashes', 'Lash lift', 'Brow shape', 'Brow tint'] },
  { id: 'trainer', label: 'Personal trainer', place: 'Personal training', look: 'poster', services: ['One-to-one session', 'Block of 10', 'Small group', 'Online coaching'] },
  { id: 'tattoo', label: 'Tattoo artist', place: 'Tattoo studio', look: 'ink', services: ['Consultation', 'Small piece', 'Half day', 'Full day', 'Cover-up'] },
  { id: 'massage', label: 'Massage therapist', place: 'Massage', look: 'clean', services: ['Swedish massage', 'Deep tissue', 'Sports massage', 'Prenatal massage'] },
  { id: 'other', label: 'Something else', place: '', look: 'clean', services: [] }
];

export const tradeOf = (id) => TRADES.find((trade) => trade.id === id) || TRADES.at(-1);
export const lookFor = ({ look, trade }) => (LOOKS[look] ? look : tradeOf(trade).look);
