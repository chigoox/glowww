import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { requireAdmin } from '@/lib/routeGuard';
import { sameSecret, verifyInboundSignature } from '@/lib/email/webhookAuth';
import { plain } from '@/lib/email/records';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const answer = (status, error) => NextResponse.json({ ok: false, error }, { status });

// POST: Postmark (or other) inbound webhook normalization.
// Store minimal fields for later inspection.
// Set INBOUND_WEBHOOK_SECRET for signed requests, or INBOUND_SECRET for a plain x-inbound-secret header.
export async function POST(req) {
  const { INBOUND_WEBHOOK_SECRET, INBOUND_SECRET } = process.env;
  if (!INBOUND_WEBHOOK_SECRET && !INBOUND_SECRET) return answer(503, 'Incoming email is not set up');
  const text = await req.text();
  const trusted = INBOUND_WEBHOOK_SECRET
    ? verifyInboundSignature(text, req.headers.get('x-inbound-signature'), INBOUND_WEBHOOK_SECRET)
    : sameSecret(req.headers.get('x-inbound-secret'), INBOUND_SECRET);
  if (!trusted) return answer(401, 'Invalid signature');
  try {
    const body = JSON.parse(text);
    await adminDb.collection('emailInbound').add({
      receivedAt: new Date(),
      from: body.From || body.from || body.sender || null,
      to: body.To || body.to || null,
      subject: body.Subject || body.subject || '',
      text: body.TextBody || body.text || '',
      html: body.HtmlBody || body.html || '',
      headers: body.Headers || body.headers || [],
      ...(process.env.STORE_INBOUND_RAW ? { raw: body } : {})
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return emailFailure(e);
  }
}

// GET list recent inbound emails: one mailbox for the whole platform, so admins only
export async function GET(req) {
  const { response } = await requireAdmin(req);
  if (response) return response;
  try {
    const limit = Math.min(Math.max(Number(new URL(req.url).searchParams.get('limit')) || 50, 1), 200);
    const snap = await adminDb.collection('emailInbound').orderBy('receivedAt', 'desc').limit(limit).get();
    return NextResponse.json({ ok: true, items: snap.docs.map(plain) });
  } catch (e) {
    return emailFailure(e);
  }
}
