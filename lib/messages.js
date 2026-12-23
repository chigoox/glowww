// Messages from the contact forms on a site: in from a visitor, out to its owner.
import { adminDb } from '@/lib/firebaseAdmin';
import { slowDown } from '@/lib/accounts';
import { sendCustomEmail } from '@/lib/email/send';
import { answersOf, fieldsIn, isBlank, problemsWith, senderOf } from '@/lib/formFields';
import { isDocId, no } from '@/lib/routeGuard';
import { pagesShown } from '@/lib/publishing';
import { readPageContent } from '@/lib/sites';

const MOST = 100_000; // characters in one message, well inside what a record can hold
const messagesOf = (uid) => adminDb.collection('users').doc(uid).collection('messages');
const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The form as its page was saved. What the visitor's browser says about it, such as
// who it belongs to or what it asks, is never taken as true.
async function openForm({ ownerId, siteId, pageId, formId }) {
  if (![ownerId, siteId, pageId, formId].every(isDocId)) throw no('BAD_REQUEST', 'This form could not be found');
  const siteRef = adminDb.collection('users').doc(ownerId).collection('sites').doc(siteId);
  const site = await siteRef.get();
  const page = site.data()?.isPublished && await siteRef.collection(pagesShown(site.data())).doc(pageId).get();
  if (!page?.exists) throw no('NOT_FOUND', 'This form is no longer here');
  const content = readPageContent({ ...page.data(), id: page.id });
  const read = (id) => (Object.hasOwn(content, id) ? content[id] : undefined);
  const fields = fieldsIn(read, formId);
  if (!fields.length) throw no('NOT_FOUND', 'This form is no longer here');
  return { site: site.data(), page: page.data(), form: read(formId), fields };
}

export async function takeMessage({ values, leaveEmpty, ...where }, address) {
  const { site, page, form, fields } = await openForm(where);
  const problems = problemsWith(fields, values);
  if (Object.keys(problems).length) throw Object.assign(no('BAD_REQUEST', 'Some answers need another look'), { problems });
  if (isBlank(fields, values)) throw no('BAD_REQUEST', 'Fill in the form before you send it');
  const answers = answersOf(fields, values);
  if (answers.reduce((total, { value }) => total + value.length, 0) > MOST) throw no('BAD_REQUEST', 'This is too long to send. Please shorten it.');

  const { ownerId, siteId, pageId } = where;
  await slowDown('form', [siteId, address], 5, 10);
  await slowDown('form-site', [siteId], 100, 60);

  // People can't see the last field, so only a robot fills it in.
  const junk = Boolean(leaveEmpty);
  const message = {
    siteId, siteName: site.name || '', pageId, pageName: page.title || page.name || '', formTitle: form.props?.formTitle || '',
    ...senderOf(answers), answers, createdAt: Date.now(), read: false, junk
  };
  await messagesOf(ownerId).add(message);
  if (!junk) await tellOwner(ownerId, message).catch((error) => console.error('A message was kept, but its email was not sent:', error));
}

async function tellOwner(ownerId, { name, email, siteName, answers }) {
  const to = (await adminDb.collection('users').doc(ownerId).get()).data()?.email;
  if (!to) return;
  const from = name.replace(/\s+/g, ' ').slice(0, 80) || email || 'a visitor';
  const inbox = new URL('/dashboard?tab=messages', process.env.PLATFORM_BASE_URL).href;
  await sendCustomEmail({
    to, replyTo: email || undefined,
    subject: `New message from ${from}${siteName ? ` on ${siteName}` : ''}`,
    html: answers.map(({ label, value }) => `<p><strong>${escapeHtml(label)}</strong><br>${escapeHtml(value).replace(/\r?\n/g, '<br>')}</p>`).join('')
      + `<p>${email ? 'Reply to this email to answer them. ' : ''}<a href="${escapeHtml(inbox)}">See all your messages</a></p>`
  });
}

export async function unreadCount(uid) {
  return (await messagesOf(uid).where('junk', '==', false).where('read', '==', false).count().get()).data().count;
}

export async function listMessages(uid, { junk = false, limit = 20, before }) {
  let query = messagesOf(uid).where('junk', '==', junk);
  if (before) query = query.where('createdAt', '<', before);
  const docs = (await query.orderBy('createdAt', 'desc').limit(limit + 1).get()).docs.map((d) => ({ ...d.data(), id: d.id }));
  const messages = docs.slice(0, limit);
  return { messages, nextCursor: docs.length > limit ? messages.at(-1).createdAt : null };
}

async function find(uid, id) {
  if (!isDocId(id)) throw no('BAD_REQUEST', 'Which message?');
  const ref = messagesOf(uid).doc(id);
  if (!(await ref.get()).exists) throw no('NOT_FOUND', 'This message has already been deleted');
  return ref;
}

const MARKS = ['read', 'junk'];
export async function markMessage(uid, { id, ...marks }) {
  const names = Object.keys(marks);
  if (!names.length || !names.every((name) => MARKS.includes(name) && typeof marks[name] === 'boolean')) throw no('BAD_REQUEST', 'A message can only be marked as read or as junk');
  await (await find(uid, id)).update(marks);
}

export async function deleteMessage(uid, id) {
  await (await find(uid, id)).delete();
}
