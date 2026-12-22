import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { readJson, refuse, requireSiteOwner, requireUser } from '@/lib/routeGuard';
import { ownOnly, ownRecord, plain } from '@/lib/email/records';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/email/drafts?siteId=... -> list drafts for site (not sent yet)
export async function GET(req) {
  const siteId = new URL(req.url).searchParams.get('siteId');
  const { user, response } = await requireSiteOwner(req, siteId);
  if (response) return response;
  try {
    const snap = await adminDb.collection('emailDrafts').where('siteId', '==', siteId).orderBy('updatedAt', 'desc').limit(200).get();
    return NextResponse.json({ ok: true, drafts: ownOnly(snap, user).docs.map(plain) });
  } catch (e) {
    return emailFailure(e);
  }
}

// POST create/update draft
// Body: { id?, siteId, to, subject, body, mode:'template'|'custom', templateKey?, marketing:boolean }
export async function POST(req) {
  const { id, siteId, to = '', subject = '', body = '', mode = 'template', templateKey = '', marketing = false } = await readJson(req);
  const { user, response } = await requireSiteOwner(req, siteId);
  if (response) return response;
  if (![to, subject, body, templateKey].every((value) => typeof value === 'string')) return refuse('BAD_REQUEST', 'This draft could not be read');
  if (!['template', 'custom'].includes(mode)) return refuse('BAD_REQUEST', 'Unknown mode');
  if (!subject) return refuse('BAD_REQUEST', 'subject required');
  if (mode === 'template' && !templateKey) return refuse('BAD_REQUEST', 'templateKey required');
  if (mode === 'custom' && !body) return refuse('BAD_REQUEST', 'body required');
  try {
    const now = new Date();
    const draft = { userId: user.uid, siteId, to, subject, body, mode, templateKey: templateKey || null, marketing: Boolean(marketing), updatedAt: now };
    if (id) {
      const existing = await ownRecord('emailDrafts', id, user);
      if (!existing) return refuse('NOT_FOUND', 'Draft not found');
      await existing.ref.update(draft);
      return NextResponse.json({ ok: true, id });
    }
    const ref = await adminDb.collection('emailDrafts').add({ ...draft, createdAt: now });
    return NextResponse.json({ ok: true, id: ref.id });
  } catch (e) {
    return emailFailure(e);
  }
}

// DELETE body: { id }
export async function DELETE(req) {
  const { id } = await readJson(req);
  const { user, response } = await requireUser(req);
  if (response) return response;
  try {
    const draft = await ownRecord('emailDrafts', id, user);
    if (!draft) return refuse('NOT_FOUND', 'Draft not found');
    await draft.ref.delete();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return emailFailure(e);
  }
}
