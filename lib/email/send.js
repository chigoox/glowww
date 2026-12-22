// Every email leaves through here: who it is from, whether it may go, and the
// record of it.
import { db } from '../firebaseAdmin';
import { resolveBranding } from './branding';
import { renderEmail } from './render';
import { getTemplateDefinition, assertTemplateData, templateAllowsUnsub } from './registry';
import { sendPostmarkEmail, resolveServerToken } from './provider/postmark';
import { PLATFORM_SCOPE, createUnsubToken, isSuppressed, siteScope } from './suppression';
import { checkWarmupCap } from './warmup';
import { reserveSend } from './quotas';
import { EmailError } from './error';

const ONE_ADDRESS = /^[^\s@,;|<>"]+@[^\s@,;|<>"]+\.[^\s@,;|<>"]+$/;

export function assertOneAddress(to) {
  if (typeof to !== 'string' || !ONE_ADDRESS.test(to)) throw new EmailError(400, 'Enter one email address');
}

function platformUrl() {
  if (!process.env.PLATFORM_BASE_URL) throw new EmailError(503, 'PLATFORM_BASE_URL is not set');
  return new URL(process.env.PLATFORM_BASE_URL);
}

// The email provider only sends for an address we have proved is ours.
export const senderHost = () => platformUrl().hostname;

export function siteTemplate(templateKey) {
  const def = getTemplateDefinition(templateKey);
  if (!def || def.audience !== 'site-user') throw new EmailError(400, 'Unknown template');
  return def;
}

const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const withoutTags = (html) => html.replace(/<[^>]+>/g, ' ');

/**
 * @param {object} email
 * @param {(links: { branding: object, unsubscribeUrl: string|null }) => Promise<{ subject: string, html: string, text: string }>} email.write
 */
async function deliver({ to, siteId, userId, userEmail, replyTo, templateKey, category, canUnsubscribe, data, isTest, headers, write }) {
  assertOneAddress(to);
  if (siteId && !userId) throw new EmailError(400, 'userId required with siteId');

  const branding = await resolveBranding({ siteId, userId, userEmail });
  if (!branding) throw new EmailError(404, 'Site not found');

  const allHeaders = { 'X-Template': templateKey, ...(siteId ? { 'X-Site-ID': siteId } : {}), ...(isTest ? { 'X-Test-Send': 'true' } : {}), ...headers };
  let unsubscribeUrl = null;
  if (canUnsubscribe) {
    if (!isTest && await isSuppressed({ email: to, userId, siteId })) {
      throw new EmailError(409, 'This person has unsubscribed from your marketing emails');
    }
    const token = createUnsubToken({ email: to, scope: siteId ? siteScope(userId, siteId) : PLATFORM_SCOPE });
    unsubscribeUrl = new URL(`/api/email/unsubscribe?token=${token}`, platformUrl()).href;
    allHeaders['List-Unsubscribe'] = `<${unsubscribeUrl}>`;
    allHeaders['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  const from = `no-reply@${senderHost()}`;
  const { subject, html, text } = await write({ branding, unsubscribeUrl });

  const giveBack = userId && !isTest ? await reserveSend(userId) : async () => {};
  const warmup = await checkWarmupCap({ domain: senderHost() });
  if (!warmup.allowed) {
    await giveBack();
    throw new EmailError(429, 'Too many emails have gone out today. Please try again tomorrow.');
  }

  const record = db.collection('emailMessages').doc();
  await record.set({
    userId: userId || null, siteId: siteId || null, to, from, subject, templateKey, category, data,
    status: 'queued', provider: 'postmark', providerMessageId: null, createdAt: new Date(), lastEventAt: null, test: Boolean(isTest)
  });

  const sent = await sendPostmarkEmail({
    token: resolveServerToken({ category, scope: siteId ? 'site-shared' : 'platform' }),
    from, to, subject, html, text, headers: allHeaders, replyTo: replyTo || branding.supportEmail || undefined
  }).catch((error) => ({ error: { code: 'NOT_SENT', message: error.message } }));

  if (sent.error) {
    await record.set({ status: 'bounced', error: sent.error, lastEventAt: new Date() }, { merge: true });
    await giveBack();
    throw new EmailError(502, `The email could not be sent: ${sent.error.message}`);
  }
  // It has gone. A failure to note that must not make anyone send it twice.
  await record.set({ status: 'sent', providerMessageId: sent.providerMessageId, sentAt: new Date(), lastEventAt: new Date(), attempts: sent.attempts }, { merge: true })
    .catch((error) => console.error('Could not record a sent email:', error));
  return { ok: true, messageId: record.id, providerMessageId: sent.providerMessageId };
}

/**
 * Sends a ready-made template. A business may only use the ones written for its
 * own customers; account emails such as password resets need `platform: true`.
 */
export async function sendEmail({ to, templateKey, data = {}, siteId = null, userId = null, userEmail, replyTo, overrideSubject, isTest = false, platform = false }) {
  const def = platform ? getTemplateDefinition(templateKey) : siteTemplate(templateKey);
  if (!def) throw new EmailError(400, 'Unknown template');
  try {
    assertTemplateData(def, data);
  } catch (error) {
    throw new EmailError(400, error.message);
  }
  return deliver({
    to, siteId, userId, userEmail, replyTo, templateKey, data, isTest,
    category: def.category,
    canUnsubscribe: templateAllowsUnsub(def),
    headers: { 'X-Audience': def.audience },
    write: ({ branding }) => writeTemplate(def, { branding, data, to, overrideSubject })
  });
}

export async function writeTemplate(def, { branding, data, to, overrideSubject }) {
  try {
    const subject = overrideSubject || def.subject(data, branding);
    return { subject, ...(await renderEmail(def.component, { ...data, branding, data, to })) };
  } catch (error) {
    throw new EmailError(400, `This template cannot be filled in with these details: ${error.message}`);
  }
}

/** Sends a message the business wrote itself. */
export async function sendCustomEmail({ to, subject, html, text, marketing = false, siteId, userId, userEmail, isTest = false }) {
  if (typeof subject !== 'string' || !subject || typeof html !== 'string' || !html) throw new EmailError(400, 'A subject and a message are required');
  const base = isTest ? 'custom.test' : 'custom';
  return deliver({
    to, siteId, userId, userEmail, isTest,
    templateKey: marketing && !isTest ? 'custom.marketing' : base,
    category: marketing ? 'marketing' : 'transactional',
    canUnsubscribe: Boolean(marketing),
    data: { custom: true, marketing: Boolean(marketing) },
    write: async ({ branding, unsubscribeUrl }) => ({ subject, html: page({ subject, html, branding, unsubscribeUrl, isTest }), text: plainText({ text: text || withoutTags(html), unsubscribeUrl }) })
  });
}

function page({ subject, html, branding, unsubscribeUrl, isTest }) {
  const footer = [
    isTest ? 'Test preview, sent only to you.' : `Sent by ${escapeHtml(branding.brandName)}.`,
    unsubscribeUrl && `<a href="${unsubscribeUrl}" style="color:#666">Unsubscribe</a>`
  ].filter(Boolean).join(' ');
  return '<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;padding:16px;background:#fafafa;color:#222">'
    + `<h2 style="margin-top:0;font-weight:600">${escapeHtml(subject)}</h2><div>${html}</div>`
    + `<hr style="margin:32px 0"/><div style="font-size:12px;color:#666">${footer}</div></body></html>`;
}

const plainText = ({ text, unsubscribeUrl }) => (unsubscribeUrl ? `${text}\n\nUnsubscribe: ${unsubscribeUrl}` : text);
