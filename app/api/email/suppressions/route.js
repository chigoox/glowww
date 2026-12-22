import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { isAdminUser, isDocId, readJson, refuse, requireAdmin, requireSiteOwner, requireUser } from '@/lib/routeGuard';
import { PLATFORM_SCOPE, addSuppression, isScopeOf, siteScope } from '@/lib/email/suppression';
import { assertOneAddress } from '@/lib/email/send';
import { plain } from '@/lib/email/records';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The list for a site belongs to its owner, and the platform's own to admins.
async function listFor(req, { siteId, scope }) {
  if (scope === PLATFORM_SCOPE) {
    const { response } = await requireAdmin(req);
    return { response, scope };
  }
  const { user, response } = await requireSiteOwner(req, siteId);
  return response ? { response } : { scope: siteScope(user.uid, siteId) };
}

// GET /api/email/suppressions?siteId=...&email=...
export async function GET(req) {
  const params = new URL(req.url).searchParams;
  const { scope, response } = await listFor(req, { siteId: params.get('siteId'), scope: params.get('scope') });
  if (response) return response;
  try {
    let q = adminDb.collection('emailSuppression').where('scope', '==', scope).orderBy('createdAt', 'desc');
    if (params.get('email')) q = q.where('email', '==', params.get('email').toLowerCase());
    const snap = await q.limit(500).get();
    return NextResponse.json({ ok: true, suppressions: snap.docs.map(plain) });
  } catch (e) {
    return emailFailure(e);
  }
}

// POST { siteId, email, reason? }
export async function POST(req) {
  const { siteId, scope: asked, email, reason } = await readJson(req);
  const { scope, response } = await listFor(req, { siteId, scope: asked });
  if (response) return response;
  try {
    assertOneAddress(email);
    await addSuppression({ email, scope, reason: typeof reason === 'string' && reason ? reason : 'manual' });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return emailFailure(e);
  }
}

// DELETE { id }
export async function DELETE(req) {
  const { id } = await readJson(req);
  const { user, response } = await requireUser(req);
  if (response) return response;
  try {
    const snap = isDocId(id) && await adminDb.collection('emailSuppression').doc(id).get();
    const theirs = snap && snap.exists && (isScopeOf(snap.data().scope, user.uid) || await isAdminUser(user));
    if (!theirs) return refuse('NOT_FOUND', 'Not on your list');
    await snap.ref.delete();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return emailFailure(e);
  }
}
