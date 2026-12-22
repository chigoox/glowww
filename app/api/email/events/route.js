import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { verifyPostmarkSignature } from '@/lib/email/webhookAuth';
import { PLATFORM_SCOPE, addSuppression, siteScope } from '@/lib/email/suppression';
import { emailFailure } from '@/lib/email/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/email/events
// Postmark webhooks (single event payload). Configure in Postmark dashboard, with
// POSTMARK_WEBHOOK_SECRET sent in the X-Postmark-Webhook-Secret header.

// Stops marketing to an address that bounces or complains, for the site that wrote to it.
async function autoSuppressEmail(email, reason, message) {
  if (!email) return;
  const { userId, siteId } = message;
  const ownScope = userId ? siteScope(userId, siteId) : `site:${siteId}`;
  await addSuppression({ email, scope: siteId ? ownScope : PLATFORM_SCOPE, reason, automated: true, source: 'postmark_webhook' });
}

async function findMessagesByProviderId(providerMessageId) {
  const snap = await adminDb.collection('emailMessages').where('providerMessageId', '==', providerMessageId).get();
  return snap.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
}

async function updateMessages(ids, patch) {
  const batch = adminDb.batch();
  ids.forEach((id) => batch.set(adminDb.collection('emailMessages').doc(id), patch, { merge: true }));
  await batch.commit();
}

export async function POST(req) {
  const secret = process.env.POSTMARK_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ ok: false, error: 'Delivery reports are not set up' }, { status: 503 });
  const body = await req.text();
  if (!verifyPostmarkSignature(body, req.headers.get('x-postmark-webhook-secret'), secret)) {
    return NextResponse.json({ ok: false, error: 'Invalid signature' }, { status: 401 });
  }
  try {
    const payload = JSON.parse(body);
    const recordType = payload.RecordType;
    const messageId = payload.MessageID;

    if (!recordType || !messageId) {
      return NextResponse.json({ ok: false, error: 'Missing RecordType or MessageID' }, { status: 400 });
    }

    const matches = await findMessagesByProviderId(messageId);
    if (!matches.length) {
      // Not found yet (possible race); accept anyway
      return NextResponse.json({ ok: true, note: 'Message not found' });
    }

    const now = new Date();
    let patch = { lastEventAt: now };

    switch (recordType) {
      case 'Bounce': {
        const bounceType = payload.Type; // HardBounce, SoftBounce, etc.
        const email = payload.Email;
        patch.status = 'bounced';
        patch.bounceType = bounceType || null;
        patch.bounceDescription = payload.Description || null;
        
        // Auto-suppress for hard bounces and certain soft bounces
        if (email && (bounceType === 'HardBounce' || bounceType === 'SpamNotification' || bounceType === 'ManuallyDeactivated')) {
          const messageData = matches[0]?.data;
          await autoSuppressEmail(email, `bounce_${bounceType.toLowerCase()}`, messageData);
        }
        break;
      }
      case 'SpamComplaint': {
        const email = payload.Email;
        patch.status = 'complaint';
        patch.complaint = { receivedAt: now };
        
        // Auto-suppress all spam complaints
        if (email) {
          const messageData = matches[0]?.data;
          await autoSuppressEmail(email, 'complaint', messageData);
        }
        break;
      }
      case 'Delivery': {
        patch.status = 'delivered';
        patch.deliveredAt = now;
        break;
      }
      case 'Open': {
        patch.openedAt = matches[0].data.openedAt || now; // preserve existing
        patch.opensCount = (matches[0].data.opensCount || 0) + 1;
        break;
      }
      case 'Click': {
        patch.clicksCount = (matches[0].data.clicksCount || 0) + 1;
        if (!matches[0].data.openedAt) patch.openedAt = now; // infer open
        break;
      }
      default: {
        patch.unhandledRecordType = recordType;
      }
    }

    await updateMessages(matches.map(m => m.id), patch);
    return NextResponse.json({ ok: true, updated: matches.length, recordType });
  } catch (e) {
    return emailFailure(e);
  }
}
