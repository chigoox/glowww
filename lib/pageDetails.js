// What somebody has typed to build a page from: a blank one, the one they left
// last time, and the links in it. pageBuilder.js turns it into the page.
import { siteLink } from './siteMenu';
import { tradeOf } from './pageLooks';

const said = (value) => (typeof value === 'string' ? value.trim() : '');

const PROFILES = {
  instagram: 'https://www.instagram.com/', tiktok: 'https://www.tiktok.com/@', facebook: 'https://www.facebook.com/',
  youtube: 'https://www.youtube.com/@', x: 'https://x.com/', threads: 'https://www.threads.com/@'
};
export const NETWORKS = ['Instagram', 'TikTok', 'Facebook', 'YouTube', 'Threads', 'X'];

// Where a link goes once it leaves this page, or '' when it goes nowhere. People
// often type only their name on a network, so that works too.
export function linkOf(to, label) {
  const typed = said(to);
  const profile = PROFILES[said(label).toLowerCase()];
  if (profile && /^@?[\w.-]{2,}$/.test(typed)) return profile + typed.replace('@', '');
  const link = siteLink(typed);
  return /^(https?:\/\/|mailto:|tel:|sms:)/i.test(link) ? link : '';
}

export const cannotOpen = (to, label) => Boolean(said(to)) && !linkOf(to, label);

export function suggestionsFor(trade, services) {
  const there = services.map((one) => said(one?.name).toLowerCase());
  return tradeOf(trade).services.filter((name) => !there.includes(name.toLowerCase()));
}

export const started = (name = '') => ({
  name, card: '', boox: '', trade: '', look: '', color: '', headline: '', intro: '', about: '', bookingLink: '', phone: '', email: '', address: '',
  services: [], hours: [], links: [], photos: []
});

const isBlank = (value) => (Array.isArray(value) ? value.length === 0 : !said(value));

// The parts that may go into the form. Anything somebody typed themselves stays.
const onlyBlanks = (theirs, now, siteName) => Object.fromEntries(Object.entries(theirs)
  .filter(([key, value]) => !isBlank(value) && (isBlank(now[key]) || (key === 'name' && now.name === siteName))));

// What a business on Boox adds to the form. Its photos aren't here: each has to be copied first.
export function filledFrom({ business, shown, details }, now, siteName) {
  const { photos, ...theirs } = details;
  // Kept in case they disconnect Boox later, and for the AI writer to read.
  const services = shown.services.map(({ name, price, time }) => ({ name, price, minutes: time }));
  return { boox: business, ...onlyBlanks({ ...theirs, services }, now, siteName) };
}

// The same for somebody's VoidCard.
export function filledFromCard({ card, details: { photos, ...theirs } }, now, siteName) {
  return { card, ...onlyBlanks(theirs, now, siteName) };
}

const keyFor = (siteId) => `site-studio-page-details:${siteId}`;
const isRow = (one) => Boolean(one) && typeof one === 'object';
const isAddress = (one) => typeof one === 'string';

const FIRST = 'site-studio-first-page';
const A_DAY = 24 * 60 * 60 * 1000;

const read = (key, store) => {
  try {
    const kept = JSON.parse(store.getItem(key));
    return isRow(kept) ? kept : null;
  } catch {
    return null;
  }
};

/** Keeps the page somebody started on the home page until they have signed up. */
export function keepFirstPage({ name, trade, look, color }, store) {
  try {
    store.setItem(FIRST, JSON.stringify({ name, trade, look, color, at: Date.now() }));
  } catch { /* A full or blocked store only means choosing it again. */ }
}

export function firstPage(store) {
  const kept = read(FIRST, store);
  if (!kept || !(Date.now() - kept.at < A_DAY)) return null;
  const { name, trade, look, color } = kept;
  return { name, trade, look, color };
}

export function recalled(siteId, name, store) {
  const fresh = started(name);
  const kept = read(keyFor(siteId), store) || { ...firstPage(store), name };
  return Object.fromEntries(Object.entries(fresh).map(([key, blank]) => {
    const value = kept[key];
    if (Array.isArray(blank)) return [key, Array.isArray(value) ? value.filter(key === 'photos' ? isAddress : isRow) : blank];
    return [key, typeof value === 'string' ? value : blank];
  }));
}

export function remember(siteId, details, store) {
  try {
    store.setItem(keyFor(siteId), JSON.stringify(details));
    store.removeItem(FIRST);
  } catch { /* A full or blocked store only means typing it again next time. */ }
}
