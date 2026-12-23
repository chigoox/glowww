// Reads somebody's VoidCard from what it shows everyone: its data, its contact file and the
// card itself, which is the only place its photos, social links and bookings appear. Server only.
// If VoidCard gets an address of its own for these, only this file changes.
import sanitizeHtml from 'sanitize-html';
import { booxNameIn } from './booxAddress';
import { words } from './booxDetails';
import { no } from './routeGuard';
import { VOIDCARD_URL, cardPage } from './voidcardAddress';

const PATIENCE = 6000;
const REMEMBER_FOR = 60 * 1000; // long enough to fetch its photos one by one
const MOST_KEPT = 200;
const MOST_PHOTOS = 12;
const SMALLEST_DRAWN = 300; // anything drawn smaller is an icon or a face in a circle

const NETWORKS = [
  ['Instagram', 'instagram.com'], ['TikTok', 'tiktok.com'], ['Facebook', 'facebook.com'], ['YouTube', 'youtube.com'],
  ['Threads', 'threads.net', 'threads.com'], ['X', 'x.com', 'twitter.com']
];
const BOOKED_AT = [
  'booksy.com', 'thecut.co', 'styleseat.com', 'vagaro.com', 'squareup.com', 'fresha.com', 'glossgenius.com', 'calendly.com', 'cal.com',
  'acuityscheduling.com', 'as.me', 'setmore.com', 'schedulicity.com'
];

const REFUSALS = {
  404: ['NOT_FOUND', 'There’s no VoidCard at that link. Open your card, copy its link and paste it here.'],
  401: ['CARD_CLOSED', 'This card is locked with a password. Take the password off in VoidCard, fill in your page, then put it back.'],
  403: ['CARD_CLOSED', 'This card’s privacy setting is “Block everything”. Pick another one in VoidCard, fill in your page, then change it back.']
};

const isAt = (host, places) => places.some((place) => host === place || host.endsWith(`.${place}`));
const parsed = (address) => { try { return new URL(address, VOIDCARD_URL); } catch { return null; } };

/* Its photos */

// Our server opens these addresses, so only the places VoidCard keeps uploads are let through.
const PHOTOS = process.env.VOIDCARD_PHOTOS;
function isPhoto(address) {
  if (PHOTOS && address.startsWith(PHOTOS)) return true;
  const { protocol, host, pathname } = parsed(address);
  return protocol === 'https:' && pathname.includes('/storage/v1/object/public/') && isAt(host, ['supabase.co', 'cdn.vcard.ed5enterprise.com']);
}

// VoidCard draws most pictures through a shrinking service. This is the one it started from.
function originalOf(src) {
  const address = parsed(src);
  if (!address) return '';
  return address.pathname === '/_next/image' ? parsed(address.searchParams.get('url'))?.href || '' : address.href;
}

/* The card itself */

function readPage(html) {
  const [links, photos] = [[], []];
  sanitizeHtml(html, {
    allowedTags: [],
    onOpenTag(tag, { href, src, width }) {
      if (tag === 'img' && src && !(Number(width) < SMALLEST_DRAWN)) photos.push(originalOf(src));
      const link = tag === 'a' ? href : tag === 'iframe' && src;
      const address = link && /^https?:/i.test(link) && parsed(link);
      if (address) links.push(address);
    }
  });
  const leads = links.filter(({ pathname }) => pathname.length > 1);
  const at = (...places) => leads.find(({ host }) => isAt(host, places))?.href || '';
  return {
    boox: leads.filter(({ pathname }) => /^\/[^/]+\/Booking\/?$/.test(pathname)).map(({ href }) => booxNameIn(href)).find(Boolean) || '',
    bookingLink: at(...BOOKED_AT),
    links: NETWORKS.map(([label, ...places]) => ({ label, to: at(...places) })).filter(({ to }) => to),
    photos: photos.filter((address) => address && isPhoto(address))
  };
}

/* Its contact file */

const plain = (value = '') => value.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim();

function readContact(file) {
  const line = (name) => new RegExp(`^${name}(?:;[^:\r\n]*)?:(.*)$`, 'mi').exec(file)?.[1].trim();
  return {
    person: plain(line('FN')).replace(/^@.*/s, ''), business: plain(line('ORG')), phone: plain(line('TEL')), email: plain(line('EMAIL')),
    address: plain(line('ADR')?.replace(/^;+|;+$/g, '')).split(/\s*\n\s*/).map((part) => part.replace(/,$/, '')).filter(Boolean).join(', ')
  };
}

/* All of it */

const get = (address) => fetch(address, { cache: 'no-store', signal: AbortSignal.timeout(PATIENCE) });

async function partOf(address) {
  try {
    const response = await get(address);
    if (!response.ok) throw new Error(`VoidCard answered ${response.status}`);
    return await response.text();
  } catch (error) {
    console.error('Could not read part of a card:', error.message);
    return '';
  }
}

async function ask(name) {
  const response = await get(`${cardPage(name)}/data.json`).catch((error) => {
    console.error('Could not reach VoidCard:', error.message);
    return null;
  });
  if (REFUSALS[response?.status]) throw no(...REFUSALS[response.status]);
  const about = response?.ok ? await response.json().catch(() => null) : null;
  if (!about) throw no('CARD_AWAY', 'VoidCard isn’t answering right now. Try again in a minute.');

  const [contact, page] = await Promise.all([partOf(`${cardPage(name)}/vcard.vcf`).then(readContact), partOf(cardPage(name)).then(readPage)]);
  const face = originalOf(words(about.avatar_url));
  const photos = [...new Set(page.photos)].slice(0, MOST_PHOTOS);
  return {
    boox: page.boox,
    details: {
      name: contact.business || words(about.display_name) || contact.person,
      intro: words(about.bio).replace(/\s+/g, ' '),
      phone: contact.phone, email: contact.email, address: contact.address,
      bookingLink: page.bookingLink, links: page.links,
      photos: photos.length || !face || !isPhoto(face) ? photos : [face]
    }
  };
}

const kept = new Map();

// `name` comes from cardNameIn. A refusal isn't remembered: they may be about to fix it.
export async function readCard(name) {
  const last = kept.get(name);
  if (last && Date.now() < last.until) return last.card;
  const card = await ask(name);
  if (kept.size >= MOST_KEPT) kept.delete(kept.keys().next().value);
  kept.set(name, { card, until: Date.now() + REMEMBER_FOR });
  return card;
}
