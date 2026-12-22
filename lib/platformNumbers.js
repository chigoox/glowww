// What the platform admin's screens show, counted from what is stored. Anything
// we have no record of is null, never a guess.
import { adminDb } from '@/lib/firebaseAdmin';

const DAY = 24 * 60 * 60 * 1000;
const DAYS = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 };
export const daysIn = (range) => DAYS[range] || 30;

// Dates have been saved as Firestore timestamps, text and numbers.
function when(value) {
  const date = value?.toDate?.() || (value ? new Date(value) : null);
  return date && !Number.isNaN(date.getTime()) ? date : null;
}
const text = (value) => when(value)?.toISOString() || null;

export async function everyUser() {
  const { docs } = await adminDb.collection('users').get();
  return docs.map((doc) => {
    const user = doc.data();
    return { ...user, displayName: user.displayName || user.fullName, uid: doc.id };
  });
}

export async function everySite(users) {
  const nameOf = Object.fromEntries(users.map((u) => [u.uid, u]));
  const { docs } = await adminDb.collectionGroup('sites').get();
  return docs
    .map((doc) => ({ doc, path: doc.ref.path.split('/') }))
    .filter(({ path }) => path.length === 4 && path[0] === 'users')
    .map(({ doc, path: [, uid] }) => {
      const site = doc.data();
      const owner = nameOf[uid] || {};
      return {
        id: doc.id,
        userId: uid,
        name: site.name || 'Untitled',
        username: owner.username || null,
        userEmail: owner.email || null,
        subdomain: site.subdomain || null,
        customDomain: site.customDomain || null,
        thumbnail: site.thumbnail || null,
        status: site.isPublished ? 'published' : 'draft',
        createdAt: text(site.createdAt),
        updatedAt: text(site.updatedAt || site.lastModified)
      };
    });
}

export async function emailsSince(since) {
  const { docs } = await adminDb.collection('emailMessages').where('createdAt', '>=', since).get();
  return docs.map((doc) => ({ ...doc.data(), id: doc.id })).filter((m) => !m.test && m.status !== 'queued');
}

const clicked = (m) => m.clicksCount > 0;
const opened = (m) => Boolean(m.openedAt) || clicked(m);
const delivered = (m) => m.status === 'delivered' || m.status === 'complaint' || opened(m);
const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null);

export function emailRates(emails) {
  const arrived = emails.filter(delivered).length;
  return {
    totalSent: emails.length,
    deliveryRate: percent(arrived, emails.length),
    openRate: percent(emails.filter(opened).length, arrived),
    clickRate: percent(emails.filter(clicked).length, arrived),
    bounceRate: percent(emails.filter((m) => m.status === 'bounced').length, emails.length)
  };
}

export function dayByDay(range, { sites, users, emails }) {
  const days = daysIn(range);
  const series = Array.from({ length: days + 1 }, (_, i) => ({
    date: new Date(Date.now() - (days - i) * DAY).toISOString().slice(0, 10),
    sites: 0, users: 0, emailsSent: 0, emailsDelivered: 0, emailsOpened: 0, emailsClicked: 0
  }));
  const dayOf = Object.fromEntries(series.map((day) => [day.date, day]));
  const add = (at, ...fields) => {
    const day = dayOf[text(at)?.slice(0, 10)];
    if (day) fields.forEach((field) => { day[field] += 1; });
  };
  sites.forEach((s) => add(s.createdAt, 'sites'));
  users.forEach((u) => add(u.createdAt, 'users'));
  emails.forEach((m) => add(m.createdAt, 'emailsSent', ...[
    delivered(m) && 'emailsDelivered', opened(m) && 'emailsOpened', clicked(m) && 'emailsClicked'
  ].filter(Boolean)));
  return series;
}

export function latest({ sites, users, emails }, count) {
  return [
    ...sites.map((s) => ({ type: 'site_created', description: `New site "${s.name}" by ${s.username || 'someone'}`, timestamp: s.createdAt })),
    ...users.map((u) => ({ type: 'user_registered', description: `${u.displayName || u.username || 'Someone'} signed up`, timestamp: text(u.createdAt) })),
    ...emails.map((m) => ({ type: 'email_sent', description: `Email "${m.subject || ''}" to ${m.to}`, timestamp: text(m.createdAt) }))
  ]
    .filter((event) => event.timestamp)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, count);
}

// Rows as a spreadsheet file. A cell starting with = + - or @ would run as a
// formula when opened, and names and subjects are typed by strangers.
export function toCsv(columns, rows) {
  const cell = (value) => {
    const plain = value instanceof Date || value?.toDate ? text(value) : String(value ?? '');
    return `"${(/^[=+\-@\t\r]/.test(plain) ? `'${plain}` : plain).replace(/"/g, '""')}"`;
  };
  return [columns, ...rows].map((row) => row.map(cell).join(',')).join('\n');
}
