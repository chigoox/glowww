// Making, moving and deleting sites. Only the server does this, so nobody can go
// past their plan and no two sites share an address.
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebaseAdmin';
import { isDocId, no } from '@/lib/routeGuard';
import { takeTemplate } from '@/lib/gallery';
import { newSite, newPage } from '@/lib/sites';
import { subdomainProblem, toSubdomain } from '@/lib/subdomains';
import { planOf } from '@/lib/subscriptions';
import { detachDomain } from '@/lib/vercelDomains';

const userRef = (uid) => adminDb.collection('users').doc(uid);
const sitesOf = (uid) => userRef(uid).collection('sites');
const domainsOf = (uid) => adminDb.collection('domains').where('userId', '==', uid);

const EMPTY_PAGE = {
  ROOT: { type: { resolvedName: 'Root' }, isCanvas: true, props: { canvas: true }, displayName: 'Root', custom: {}, parent: null, nodes: [], linkedNodes: {} }
};

function usable(subdomain) {
  const name = typeof subdomain === 'string' ? subdomain.trim().toLowerCase() : '';
  const problem = subdomainProblem(name);
  if (problem === 'reserved') throw no('BAD_REQUEST', 'This web address is reserved. Please choose another one.');
  if (problem) throw no('BAD_REQUEST', 'Web addresses use letters, numbers and hyphens, and start and end with a letter or number.');
  return name;
}

async function isFree(t, subdomain, siteId) {
  const { docs } = await t.get(adminDb.collectionGroup('sites').where('subdomain', '==', subdomain));
  return docs.every((d) => d.id === siteId);
}

async function mustBeFree(t, subdomain, siteId) {
  if (!(await isFree(t, subdomain, siteId))) throw no('SUBDOMAIN_TAKEN', 'That web address is already in use');
}

// For a site whose owner didn't ask for an address: its name, with a number if somebody has that.
async function freeAddressFor(t, name) {
  const wanted = toSubdomain(name);
  const base = subdomainProblem(wanted) ? `${wanted && `${wanted}-`}site` : wanted;
  for (let attempt = 0; attempt < 5; attempt++) {
    const address = attempt ? `${base.slice(0, 57)}-${Math.floor(1000 + Math.random() * 9000)}` : base;
    if (await isFree(t, address)) return address;
  }
  throw no('SUBDOMAIN_TAKEN', 'That web address is already in use');
}

async function ownSite(t, uid, siteId) {
  const ref = isDocId(siteId) && sitesOf(uid).doc(siteId);
  if (!ref || !(await t.get(ref)).exists) throw no('NOT_FOUND', 'Site not found');
  return ref;
}

export async function createSite(uid, wanted) {
  const name = typeof wanted.name === 'string' ? wanted.name.trim().slice(0, 100) : '';
  if (!name) throw no('BAD_REQUEST', 'Give your site a name');
  const asked = wanted.subdomain === undefined ? null : usable(wanted.subdomain);
  const description = typeof wanted.description === 'string' ? wanted.description.trim().slice(0, 500) : '';
  const site = newSite({ name, description, subdomain: asked, userId: uid });
  const template = wanted.templateId === undefined ? null : await takeTemplate(uid, wanted.templateId);
  const page = newPage({ name: 'home', isHome: true, content: template?.page || EMPTY_PAGE });

  const subdomain = await adminDb.runTransaction(async (t) => {
    const account = (await t.get(userRef(uid))).data();
    if (!account) throw no('NOT_FOUND', 'Account not found');
    const { size } = await t.get(sitesOf(uid));
    const { tier, limits } = planOf(account);
    if (limits.maxSites !== -1 && size >= limits.maxSites) {
      throw no('SITE_LIMIT', `Your plan includes ${limits.maxSites} ${limits.maxSites === 1 ? 'site' : 'sites'}. Upgrade to add more.`);
    }
    if (asked) await mustBeFree(t, asked);
    const address = asked || await freeAddressFor(t, name);
    const ref = sitesOf(uid).doc(site.id);
    t.set(ref, { ...site, subdomain: address, isMainSite: size === 0 });
    t.set(ref.collection('pages').doc(page.id), page);
    t.update(userRef(uid), { 'usage.sitesCount': tier === 'admin' ? -1 : size + 1 });
    if (template?.toCount) t.update(template.toCount, { usageCount: FieldValue.increment(1) });
    return address;
  });
  return { id: site.id, name, subdomain };
}

// Custom domains are matched to a site by its subdomain, so they move too.
export async function moveSite(uid, siteId, wanted) {
  const subdomain = usable(wanted);
  await adminDb.runTransaction(async (t) => {
    const ref = await ownSite(t, uid, siteId);
    await mustBeFree(t, subdomain, siteId);
    const domains = await t.get(domainsOf(uid).where('siteId', '==', siteId));
    t.update(ref, { subdomain, updatedAt: FieldValue.serverTimestamp() });
    domains.docs.forEach((d) => t.update(d.ref, { site: subdomain }));
  });
  return subdomain;
}

// Visitors get a copy of the pages as they are now, all of it or none of it.
export async function publishSite(uid, siteId) {
  return adminDb.runTransaction(async (t) => {
    const ref = await ownSite(t, uid, siteId);
    const [site, pages, live] = await Promise.all([ref, ref.collection('pages'), ref.collection('live')].map((one) => t.get(one)));
    if (!pages.docs.length) throw no('BAD_REQUEST', 'This site has no pages yet. Open it and add something first.');
    const kept = new Set(pages.docs.map((page) => page.id));
    live.docs.filter((page) => !kept.has(page.id)).forEach((page) => t.delete(page.ref));
    pages.docs.forEach((page) => t.set(ref.collection('live').doc(page.id), page.data()));
    const now = FieldValue.serverTimestamp();
    const { isPublished, publishedAt } = site.data();
    t.update(ref, { isPublished: true, publishedAt: (isPublished && publishedAt) || now, liveAt: now, livePages: pages.docs.length });
    return { isPublished: true, liveAt: Date.now(), livePages: pages.docs.length };
  });
}

export async function unpublishSite(uid, siteId) {
  await adminDb.runTransaction(async (t) => {
    t.update(await ownSite(t, uid, siteId), { isPublished: false, publishedAt: null });
  });
  return { isPublished: false };
}

export async function deleteSite(uid, siteId) {
  const { ref, domains } = await adminDb.runTransaction(async (t) => {
    const ref = await ownSite(t, uid, siteId);
    const { size } = await t.get(sitesOf(uid));
    const { tier } = planOf((await t.get(userRef(uid))).data() || {});
    const domains = await t.get(domainsOf(uid).where('siteId', '==', siteId));
    t.delete(ref);
    domains.docs.forEach((d) => t.delete(d.ref));
    t.set(userRef(uid), { usage: { sitesCount: tier === 'admin' ? -1 : size - 1 } }, { merge: true });
    return { ref, domains: domains.docs.map((d) => d.id) };
  });
  // The site is gone from here on; what is left is tidying up behind it.
  await adminDb.recursiveDelete(ref);
  for (const domain of domains) await detachDomain(domain).catch((error) => console.error('Could not detach', domain, error));
}
