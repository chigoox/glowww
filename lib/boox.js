// Reads a business from Boox: its services, today's prices and how to reach it. Server only.
// Boox lets anyone read these. If it gets an address of its own for them, only this file changes.
import { bookingPage } from './booxAddress';
import { detailsOf, words } from './booxDetails';
import { no } from './routeGuard';

const DATABASE = process.env.BOOX_DATABASE || 'https://firestore.googleapis.com/v1/projects/queen-294db/databases/(default)/documents';
const SECOND = 1000;
const FRESH_FOR = 60 * SECOND; // how far a price may be behind Boox
const GOOD_FOR = 60 * 60 * SECOND; // and for how long while Boox can't be reached
const TRY_AGAIN = 15 * SECOND;
const PATIENCE = 3 * SECOND;
const MOST_KEPT = 500;

// Boox's database labels every value with its type.
const read = (value) => {
  if (!value) return undefined;
  if (value.mapValue) return record(value.mapValue.fields);
  if (value.arrayValue) return (value.arrayValue.values || []).map(read);
  if ('integerValue' in value) return Number(value.integerValue);
  return Object.values(value)[0];
};
const record = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, read(value)]));

async function find(collection, field, value, wanted, limit, signal) {
  const response = await fetch(`${DATABASE}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        select: { fields: wanted.map((fieldPath) => ({ fieldPath })) },
        from: [{ collectionId: collection }],
        where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } },
        limit
      }
    }),
    signal,
    cache: 'no-store'
  });
  if (!response.ok) throw new Error(`Boox answered ${response.status}`);
  const rows = (await response.json()).filter((row) => row.document);
  return rows.map(({ document }) => ({ id: document.name.split('/').pop(), ...record(document.fields) }));
}

const amount = (value) => (value === '' || value == null ? NaN : Number(String(value).replace(/[$,\s]/g, '')));

function priceOf(value) {
  const price = amount(value);
  if (!(price >= 0)) return '';
  return price ? `$${price.toFixed(Number.isInteger(price) ? 0 : 2)}` : 'Free';
}

function timeOf(value) {
  const minutes = amount(value);
  if (!(minutes > 0)) return '';
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} hr`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
}

const same = (one, other) => String(one || '').trim().toLowerCase() === String(other || '').trim().toLowerCase();
const isAddOn = ({ metadata }) => same(metadata?.category, 'Addon');

async function ask(name) {
  const signal = AbortSignal.timeout(PATIENCE);
  const [owner] = await find('Owners', 'userName', name, ['siteInfo'], 1, signal);
  if (!owner) return null;
  const about = owner.siteInfo || {};
  const kinds = (Array.isArray(about.categories) ? about.categories : []).map((kind) => words(kind?.name)).filter(Boolean);
  const kindOf = ({ metadata }) => kinds.findIndex((kind) => same(kind, metadata?.category));
  // The business's own order of kinds, then newest first, as Boox lists them.
  const place = (service) => (kindOf(service) < 0 ? kinds.length : kindOf(service));
  const offered = (await find('Services', 'owner', owner.id, ['name', 'description', 'metadata', 'created', 'active'], 200, signal))
    .filter((service) => words(service.name) && service.active !== false)
    .sort((one, other) => place(one) - place(other) || String(other.created || '').localeCompare(String(one.created || '')));
  const line = (service) => ({
    name: words(service.name), about: words(service.description),
    price: priceOf(service.metadata?.price), time: timeOf(service.metadata?.time), kind: kinds[kindOf(service)] || ''
  });
  const background = about.colors?.background;
  const shown = {
    name: words(about.name) || name,
    ...Object.fromEntries(['phone', 'address', 'instagram', 'tiktok'].map((way) => [way, words(about.business?.[way])])),
    behind: /^#[\da-f]{3,8}$/i.test(background) ? background : '',
    booking: bookingPage(name),
    services: offered.filter((service) => !isAddOn(service)).map(line),
    addOns: offered.filter(isAddOn).map(line)
  };
  return { shown, details: detailsOf(about) };
}

// The last answer about each business. Next.js can remember fetches itself, but it would hand
// the first visitor in a while the old prices and only then go and get the new ones.
const kept = new Map();

async function lastAnswer(name) {
  if (!kept.has(name)) {
    if (kept.size >= MOST_KEPT) kept.delete(kept.keys().next().value);
    kept.set(name, { readAt: -Infinity, askAt: -Infinity });
  }
  const last = kept.get(name);
  if (Date.now() >= last.askAt) {
    last.asking ||= ask(name)
      .then((answer) => Object.assign(last, { answer, readAt: Date.now(), askAt: Date.now() + FRESH_FOR }))
      .catch((error) => {
        console.error('Could not read a business from Boox:', error.message);
        last.askAt = Date.now() + TRY_AGAIN;
      })
      .finally(() => { last.asking = null; });
    await last.asking;
  }
  if (Date.now() - last.readAt < GOOD_FOR) return last.answer;
  throw no('BOOX_AWAY', 'Boox isn’t answering right now. Try again in a minute.');
}

// `name` is what the business is called in its Boox address. Null when there's no such business.
export const readBusiness = async (name) => (await lastAnswer(name))?.shown ?? null;

// The rest of what it says about itself, for filling in a new page.
export const readDetails = async (name) => (await lastAnswer(name))?.details ?? null;
