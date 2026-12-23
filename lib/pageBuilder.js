// Turns what somebody typed about their business into a finished page, as the editor
// saves it. Nothing on it is made up: a part they said nothing about isn't there.
import { booxNameIn, bookingPage } from './booxAddress';
import { fontNamed } from './fonts';
import { linkOf } from './pageDetails';
import { LOOKS, lookFor, tradeOf } from './pageLooks';
import { contrast } from './readable';
import { siteLink } from './siteMenu';
import { contactFile } from './voidcardAddress';

const BODY = fontNamed('Figtree');
const WIDE = 1080;
const SIDES = 24;
// The least width a wide-screen page is drawn at before phone.css takes over.
const NARROWEST = 641 - 2 * SIDES;

/* What was typed, tidied */

const said = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const each = (list, tidy) => (Array.isArray(list) ? list : []).map((item) => tidy(item || {})).filter(Boolean);
const asPrice = (price) => (/^\d+([.,]\d{1,2})?$/.test(price) ? `$${price}` : price);
const asTime = (minutes) => (/^\d+$/.test(minutes) ? `${minutes} min` : minutes);
const isPicture = (address) => /^https?:\/\/[^\s"'()\\]+$/i.test(address);

function tidied(facts) {
  const name = said(facts.name);
  const phone = said(facts.phone);
  const email = said(facts.email);
  const address = said(facts.address);
  const boox = booxNameIn(said(facts.boox));
  const { place } = tradeOf(facts.trade);
  return {
    name, phone, email, address, about: said(facts.about), headline: said(facts.headline) || name,
    intro: said(facts.intro) || [place, address].filter(Boolean).join(' at '),
    callTo: phone && siteLink(phone), writeTo: email && siteLink(email), boox, bookAt: boox ? bookingPage(boox) : linkOf(said(facts.bookingLink)),
    services: each(facts.services, (one) => said(one.name) && { name: said(one.name), price: asPrice(said(one.price)), more: [asTime(said(one.minutes)), said(one.note)].filter(Boolean).join('. ') }),
    saveTo: contactFile(said(facts.card)),
    hours: each(facts.hours, (one) => said(one.days) && said(one.times) && { days: said(one.days), times: said(one.times) }),
    links: each(facts.links, (one) => said(one.label) && linkOf(said(one.to), one.label) && { label: said(one.label), to: linkOf(said(one.to), one.label) }),
    photos: each(facts.photos, (one) => isPicture(said(one)) && said(one))
  };
}

/* Blocks. `called` is the name an owner sees in Layers. */

const block = (type, called, props, inside = [], parts) => ({ type, called, props, inside: inside.flat().filter(Boolean), parts });
const PLAIN = { width: '100%', height: 'auto', minWidth: 0, minHeight: 0, margin: '0', padding: '0', position: 'relative', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit' };
const box = (called, props, ...inside) => block('Box', called, { ...PLAIN, display: 'block', ...props }, inside);
const row = (called, props, ...inside) => block('FlexBox', called, { ...PLAIN, display: 'flex', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', ...props }, inside);
const grid = (called, columns, props, ...inside) => block('GridBox', called, { ...PLAIN, display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, ...props }, inside);
// A text block's share of a row only counts in three parts.
const text = (called, words, color, { flex, ...props } = {}) => {
  const [flexGrow, flexShrink, flexBasis] = flex?.split(' ') || [];
  return block('Text', called, { ...PLAIN, text: words, color, fontFamily: BODY, fontSize: '17px', fontWeight: '400', lineHeight: 1.6, ...(flex && { flexGrow: Number(flexGrow), flexShrink: Number(flexShrink), flexBasis }), ...props });
};
const link = (called, words, to, color, props) => block('Link', called, {
  text: words, href: to, target: /^https?:/.test(to) ? '_blank' : '_self', showIcon: false, width: 'auto', margin: '0', padding: '10px 0', display: 'inline-block',
  fontFamily: BODY, fontSize: '17px', fontWeight: '500', lineHeight: 1.6, color, colorHover: color, colorVisited: color, colorActive: color, backgroundColor: 'transparent', backgroundHover: 'transparent', textDecoration: 'underline', ...props
});
const picture = (number, src, name, props) => block('Image', `Photo ${number}`, { src, alt: `Photo ${number} from ${name}`, width: '100%', minWidth: 0, borderRadius: 0, objectFit: 'cover', objectPosition: 'center 25%', ...props });
// A picture has no share of a row, so the box around it takes one.
const pictureBeside = (number, src, name, flex, props) => box('Photo', { width: 'auto', flex }, picture(number, src, name, props));

// Fills the width it has without breaking a word or running to many lines.
function sized(words, { most, wide }, room = WIDE) {
  const longest = Math.max(...words.split(/\s+/).map((word) => word.length), 1);
  const oneWord = Math.min(room, NARROWEST) / (longest * wide);
  const twoLines = (2 * room * 0.85) / (words.length * wide);
  return `${Math.max(44, Math.floor(Math.min(most, oneWord, twoLines)))}px`;
}

/* The parts of a page. `it` is the facts, `look` the look and `on` its colors. */

const section = (called, tone, props, ...inside) => box(called, { padding: `72px ${SIDES}px`, backgroundColor: tone.behind, color: tone.words, fontFamily: BODY, ...props }, box('Inside', { maxWidth: `${WIDE}px`, margin: '0 auto', color: tone.words, fontFamily: BODY }, ...inside));
const title = (words, { heading }, tone, props) => text('Heading', words, tone.words, { heading: 2, ...heading, margin: '0 0 28px', ...props });
const pole = ({ pole: colors }) => box('Striped pole', { height: '14px', backgroundImage: `repeating-linear-gradient(135deg, ${colors.map((color, i) => `${color} ${i * 22}px ${(i + 1) * 22}px`).join(', ')})` });

const pressed = (called, words, to, { behind, words: color }, props) => block('Button', called, {
  text: words, ...(to.startsWith('#') ? { navigationType: 'scroll', scrollTarget: to.slice(1) } : { navigationType: 'external', navigationUrl: to }),
  margin: '0', padding: '14px 28px', minHeight: 52, fontFamily: BODY, fontSize: '17px', fontWeight: '600', color, backgroundColor: behind, border: 'none', borderColor: behind, boxShadow: 'none', ...props
});
const buttons = (it, look, on, props) => row('Buttons', { gap: 12, alignItems: 'center', margin: '28px 0 0', ...props },
  pressed('Main button', it.bookAt ? 'Book now' : 'Get in touch', it.bookAt || '#contact', on.button, { borderRadius: look.corners }),
  it.callTo && pressed('Call button', `Call ${it.phone}`, it.callTo, { behind: 'transparent', words: on.top.words }, { border: `2px solid ${on.top.words}`, padding: '12px 24px', borderRadius: look.corners }));

const name = (it, { title: { most, wide, ...type } }, tone, room, props) => text(it.headline === it.name ? 'Name' : 'Headline', it.headline, tone.words, { heading: 1, ...type, fontSize: sized(it.headline, { most, wide }, room), ...props });
const intro = (it, tone, props) => it.intro && text('Introduction', it.intro, tone.words, { fontSize: '21px', lineHeight: 1.45, maxWidth: '560px', ...props });

const TOPS = {
  banner: (it, look, on) => section('Top', on.top, { padding: `56px ${SIDES}px 64px` },
    name(it, look, on.top, WIDE),
    row('Beside the photo', { gap: 40, margin: '36px 0 0', alignItems: 'flex-end' },
      box('Welcome', { width: 'auto', flex: '1 1 320px' }, intro(it, on.top), buttons(it, look, on)),
      it.photos[0] && pictureBeside(1, it.photos[0], it.name, '1 1 460px', { height: 420 }))),
  beside: (it, look, on) => (it.photos[0]
    ? row('Top', { backgroundColor: on.top.behind, alignItems: 'stretch' },
      row('Welcome', { width: 'auto', flex: '1 1 420px', flexDirection: 'column', flexWrap: 'nowrap', justifyContent: 'center', padding: `72px ${SIDES}px 72px max(${SIDES}px, calc((100vw - ${WIDE}px) / 2))` },
        name(it, look, on.top, 480), intro(it, on.top, { margin: '24px 0 0' }), buttons(it, look, on)),
      pictureBeside(1, it.photos[0], it.name, '1 1 420px', { height: 640 }))
    : section('Top', on.top, { padding: `120px ${SIDES}px` }, name(it, look, on.top, WIDE), intro(it, on.top, { margin: '24px 0 0' }), buttons(it, look, on))),
  poster: (it, look, on) => box('Top', { backgroundColor: on.top.behind },
    section('Welcome', on.top, { padding: `40px ${SIDES}px 56px` }, name(it, look, on.top, WIDE),
      row('Under the name', { gap: 32, margin: '40px 0 0', alignItems: 'flex-end', justifyContent: 'space-between' }, intro(it, on.top, { width: 'auto', flex: '1 1 320px', fontWeight: '600' }), buttons(it, look, on, { width: 'auto', margin: '0' }))),
    it.photos[0] && picture(1, it.photos[0], it.name, { height: 520 })),
  plain: (it, look, on) => section('Top', on.top, { padding: `88px ${SIDES}px 40px` }, name(it, look, on.top, 860, { maxWidth: '860px' }), intro(it, on.top, { margin: '20px 0 0', color: on.top.soft }), buttons(it, look, on),
    it.photos[0] && picture(1, it.photos[0], it.name, { height: 480, margin: '56px 0 0', borderRadius: look.corners })),
  centred: (it, look, on) => section('Top', on.top, { padding: `96px ${SIDES}px` }, name(it, look, on.top, WIDE, { textAlign: 'center' }), intro(it, on.top, { margin: '24px auto 0', textAlign: 'center' }), buttons(it, look, on, { justifyContent: 'center' }))
};

// The same part kept up to date by Boox, so nobody types a price twice.
function live(it, look, on, tone) {
  const { as, size, rule } = look.prices;
  const [lineWidth, lineStyle] = rule.split(' ');
  const tiles = as === 'tiles';
  const { fontFamily, fontWeight } = look.heading;
  return block('Booking', 'Services from Boox', {
    business: it.boox, layout: as, padding: '0', maxWidth: '100%', fontSize: `${size}px`, fontWeight: tiles ? '700' : '600', lineHeight: '1.2', color: tone.words,
    ...(size > 30 && { nameFont: fontFamily, nameWeight: fontWeight }), priceFont: fontFamily, priceWeight: fontWeight, priceColor: tone.strong, detailColor: tone.soft,
    lineWidth: parseInt(lineWidth, 10), lineStyle, lineColor: tiles ? tone.strong : size > 30 ? tone.words : tone.line,
    buttonColor: [on.onPlain.behind, on.button.behind, tone.strong].find((color) => contrast(color, tone.behind) >= 3) || tone.words, buttonCorners: parseInt(look.corners, 10)
  });
}

const PRICES = {
  list(it, look, on, words) {
    const { size, rule, aside, panel } = look.prices;
    const tone = panel ? on.band : on.prices;
    const { fontFamily, fontWeight } = look.heading;
    const lines = it.boox ? [live(it, look, on, tone)] : it.services.map((one, i) => row(one.name, { flexWrap: 'nowrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 24, padding: '16px 0', ...((i > 0 || !panel) && { borderTopWidth: rule.split(' ')[0], borderTopStyle: rule.split(' ')[1], borderTopColor: size > 30 ? tone.words : tone.line }) },
      box('What', { width: 'auto', flex: '1 1 0' }, text('Service', one.name, tone.words, { fontSize: `${size}px`, fontWeight: '600', lineHeight: 1.2, ...(size > 30 && { fontFamily, fontWeight }) }), one.more && text('Details', one.more, tone.soft, { fontSize: '16px', margin: '4px 0 0' })),
      one.price && text('Price', one.price, tone.strong, { width: 'auto', flex: '0 0 auto', fontSize: `${size + 2}px`, lineHeight: 1.2, fontFamily, fontWeight })));
    const list = box('List', { width: aside ? 'auto' : '100%', ...(aside && { flex: '2 1 460px' }), ...(panel && { padding: it.boox ? '28px' : '12px 28px', borderRadius: look.corners, backgroundColor: tone.behind }) }, ...lines);
    return section(words, on.prices, { id: 'prices' }, aside
      ? row('Side by side', { gap: 32 }, title(words, look, tone, { width: 'auto', flex: '1 1 240px', margin: '0' }), list)
      : [title(words, look, on.prices), list]);
  },
  tiles(it, look, on, words) {
    const tone = on.prices;
    const count = it.services.length;
    return section(words, tone, { id: 'prices' }, title(words, look, tone), it.boox ? live(it, look, on, tone) : grid('List', count === 4 ? 2 : Math.min(count, 3), { gap: 24, rowGap: 40 }, ...it.services.map((one) => box(one.name, { padding: '18px 0 0', borderTopWidth: '8px', borderTopStyle: 'solid', borderTopColor: tone.strong },
      one.price && text('Price', one.price, tone.strong, { ...look.heading, fontSize: '56px' }),
      text('Service', one.name, tone.words, { fontSize: '24px', fontWeight: '700', lineHeight: 1.2, margin: one.price ? '10px 0 0' : '0' }), one.more && text('Details', one.more, tone.soft, { margin: '4px 0 0' })))));
  }
};

const PARTS = {
  prices: (it, look, on) => (it.boox || it.services.length > 0) && PRICES[look.prices.as](it, look, on, !it.boox && it.services.some(({ price }) => price) ? 'Prices' : 'Services'),
  photos(it, look) {
    const shown = it.photos.map((src, i) => ({ src, number: i + 1 })).slice(look.top === 'centred' ? 0 : 1);
    if (!shown.length) return null;
    const columns = shown.length === 4 ? 2 : Math.min(shown.length, 3);
    const inset = look.corners === '14px';
    const all = grid('Photos', columns, { gap: inset ? 20 : 4, ...(inset && { maxWidth: `${WIDE}px`, margin: '0 auto' }) }, ...shown.map(({ src, number }) => picture(number, src, it.name, { height: columns === 3 ? 420 : 520, borderRadius: look.corners })));
    return inset ? box('Photos', { padding: `24px ${SIDES}px 72px` }, all) : all;
  },
  about: (it, look, on) => it.about && section('About', on.plain, { id: 'about' }, title('About', look, on.plain, { margin: '0 0 20px' }), text('Story', it.about, on.plain.words, { fontSize: '20px', maxWidth: '680px' })),
  visit(it, look, on) {
    const tone = on.band;
    const opening = it.hours.length > 0 && box('Opening hours', { width: 'auto', flex: '1 1 320px' }, title('Opening hours', look, tone, { margin: '0 0 16px' }),
      ...it.hours.map(({ days, times }) => row(days, { flexWrap: 'nowrap', justifyContent: 'space-between', gap: 24, padding: '8px 0', maxWidth: '440px' }, text('Days', days, tone.words, { width: 'auto', flex: '1 1 0', fontSize: '18px' }), text('Times', times, tone.words, { width: 'auto', flex: '0 0 auto', fontSize: '18px', fontWeight: '600' }))));
    const where = it.address && box('Find us', { width: 'auto', flex: '1 1 320px' }, title('Find us', look, tone, { margin: '0 0 16px' }), text('Address', it.address, tone.words, { fontSize: '18px', padding: '8px 0', maxWidth: '360px' }),
      link('Directions', 'Get directions', `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(it.address)}`, tone.words, { fontSize: '18px' }));
    return (opening || where) && section(opening ? 'Hours and address' : 'Address', tone, { id: 'visit' }, row('Side by side', { gap: 48 }, opening, where));
  },
  contact: (it, look, on) => section('Contact', on.plain, { id: 'contact' }, row('Side by side', { gap: 40 },
    box('Ways to reach us', { width: 'auto', flex: '1 1 300px' }, title('Get in touch', look, on.plain, { margin: '0 0 16px' }),
      it.callTo && box('Phone', {}, link('Phone', it.phone, it.callTo, on.plain.words, { fontSize: '20px' })), it.writeTo && box('Email', {}, link('Email', it.email, it.writeTo, on.plain.words, { fontSize: '20px' })),
      it.saveTo && pressed('Save contact button', 'Save my contact', it.saveTo, { behind: 'transparent', words: on.plain.words }, { border: `2px solid ${on.plain.words}`, padding: '12px 24px', margin: '20px 0 0', borderRadius: look.corners })),
    // Forms keep a light box of their own, so what people type can be read in any look.
    box('Message', { width: 'auto', flex: '1 1 440px', color: '#171717', backgroundColor: '#ffffff', borderRadius: look.corners }, form(look, on))))
};

const QUESTIONS = [['Your name', 'text', true], ['Email', 'email', true], ['Phone', 'tel', false], ['Message', 'textarea', true]];
function form(look, on) {
  const { behind } = on.onPlain;
  const corners = look.corners === '0' ? '0px' : look.corners;
  const questions = QUESTIONS.map(([labelText, inputType, required]) => block('FormInput', labelText, {
    labelText, inputType, required, placeholder: '', minHeight: 0, margin: '0', labelFontFamily: BODY, labelFontSize: '16px', inputFontFamily: BODY, inputFontSize: '16px', inputHeight: '48px', inputBorderColor: '#8a8a8a', inputBorderRadius: corners, borderRadius: 0,
    focusBorderColor: '#171717', focusBoxShadow: '0 0 0 2px rgba(23, 23, 23, 0.25)'
  }));
  return block('Form', 'Message form', {
    formTitle: '', formDescription: '', submitButtonText: 'Send message', maxWidth: '100%', padding: look.corners === '14px' ? '28px' : '24px', backgroundColor: '#ffffff', borderColor: '#d4d4d4', borderStyle: 'solid', borderWidth: '1px', borderRadius: corners, boxShadow: 'none', submitButtonColor: behind
  }, [], (id) => ({ [`${id}_drop_area`]: block('FormInputDropArea', 'Questions', {}, questions) }));
}

const end = (it, look, on) => section('Page end', on.top, { padding: `48px ${SIDES}px` }, row('Side by side', { gap: 24, alignItems: 'center', justifyContent: 'space-between' },
  text('Name', it.name, on.top.words, { ...look.heading, fontSize: '32px', width: 'auto', flex: '1 1 240px' }),
  it.links.length > 0 && row('Links', { width: 'auto', gap: 24 }, ...it.links.map(({ label, to }) => link(label, label, to, on.top.words)))));

const menu = (it, look, on) => block('NavBar', 'Menu', {
  backgroundColor: on.top.behind, borderBottom: 'none', boxShadow: 'none', isSafeArea: true, layout: { padding: { top: 10, right: SIDES, bottom: 10, left: SIDES }, containerMaxWidth: WIDE },
  showHomePage: false, cart: { enabled: false }, logo: { type: 'text', content: it.name, size: 24, fontFamily: look.heading.fontFamily, fontWeight: look.heading.fontWeight, color: on.top.words },
  navItemStyles: { borderRadius: look.corners === '14px' ? 8 : parseInt(look.corners, 10), fontFamily: BODY, color: on.top.words, activeColor: on.top.words }, ctaButton: { show: true, text: it.bookAt ? 'Book now' : 'Get in touch', action: it.bookAt || '#contact', color: on.button.behind }
});

/* The page as it is saved: every block by its name, and who holds whom. */

const slug = (called) => called.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'block';

function saved(page, called) {
  const nodes = {};
  const add = ({ type, called: shown, props, inside, parts }, parent, wanted) => {
    let id = wanted;
    for (let n = 2; nodes[id]; n += 1) id = `${wanted}-${n}`;
    nodes[id] = { type: { resolvedName: type }, isCanvas: ['Root', 'Box', 'FlexBox', 'GridBox', 'FormInputDropArea'].includes(type), props, displayName: type, custom: { displayName: shown }, parent, hidden: false, nodes: [], linkedNodes: {} };
    nodes[id].nodes = inside.map((child) => add(child, id, slug(child.called)));
    nodes[id].linkedNodes = Object.fromEntries(Object.entries(parts?.(id) || {}).map(([key, child]) => [key, add(child, id, key)]));
    return id;
  };
  add(page, null, called);
  return nodes;
}

export function buildPage(facts) {
  const it = tidied(facts);
  const look = LOOKS[lookFor(facts)];
  const on = look.paint(/^#[\da-f]{6}$/i.test(facts.color) ? facts.color : look.color);
  return saved(block('Root', 'Page', { canvas: true, width: '100%', minHeight: '100vh', padding: 0, margin: 0, backgroundColor: on.plain.behind, color: on.plain.words, fontFamily: BODY }, [
    menu(it, look, on),
    look.pole && pole(on),
    TOPS[look.top](it, look, on),
    ...look.order.map((part) => PARTS[part](it, look, on)),
    look.pole && pole(on),
    end(it, look, on)
  ]), 'ROOT');
}
