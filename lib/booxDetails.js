// What a business says about itself on Boox, as pageBuilder.js likes to be told. Server only.
import { plainText } from './productForm';

const PHOTOS = process.env.BOOX_PHOTOS || 'https://firebasestorage.googleapis.com/';
const MOST_PHOTOS = 12;
const WEEK = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];

export const words = (value) => (typeof value === 'string' && value !== 'null' ? plainText(value) : '');
const all = (list) => (Array.isArray(list) ? list : []);

function clock(value) {
  const [, hour, minute] = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value) || [];
  return hour && `${Number(hour) % 12 || 12}${minute === '00' ? '' : `:${minute}`}${hour < 12 ? 'am' : 'pm'}`;
}

function timesOn(day) {
  if (day?.closed) return 'Closed';
  const [from, to] = [clock(day?.open), clock(day?.close)];
  return from && to ? `${from} to ${to}` : '';
}

function hoursOf(week) {
  const lines = [];
  WEEK.forEach(([key, day], at) => {
    const times = timesOn(week?.[key]);
    const last = lines.at(-1);
    if (times && last?.times === times && last.until === at - 1) Object.assign(last, { days: [...last.days, day], until: at });
    else if (times) lines.push({ days: [day], times, until: at });
  });
  if (lines.every(({ times }) => times === 'Closed')) return [];
  return lines.map(({ days, times }) => ({ days: days.length < 3 ? days.join(' and ') : `${days[0]} to ${days.at(-1)}`, times }));
}

// Anyone can write anything in their own Boox record, and these addresses are opened by our
// server, so only the place Boox puts uploads is let through.
const isPhoto = (address) => typeof address === 'string' && address.startsWith(PHOTOS);

export function detailsOf(site = {}) {
  const { phone, address, instagram, tiktok, hours } = site.business || {};
  const photos = [...all(site.portfolio).flatMap((set) => all(set?.images)), ...all(site.categories).map((kind) => kind?.image)];
  return {
    name: words(site.name),
    intro: [site.heading, site.subHeading].map(words).filter(Boolean).map((line, at, lines) => (at < lines.length - 1 && !/[.!?…]$/.test(line) ? `${line}.` : line)).join(' '),
    about: words(site.description), phone: words(phone), address: words(address),
    hours: hoursOf(hours),
    links: [['Instagram', words(instagram)], ['TikTok', words(tiktok)]].filter(([, to]) => to).map(([label, to]) => ({ label, to })),
    photos: [...new Set(photos.filter(isPhoto))].slice(0, MOST_PHOTOS)
  };
}
