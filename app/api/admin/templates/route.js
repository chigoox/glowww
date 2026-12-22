import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebaseAdmin';
import { platformFailure } from '@/lib/platformFailure';
import { isDocId, no, readJson, refused, requireAdmin } from '@/lib/routeGuard';
import { REVIEW_FIELDS, forReview, insideTemplate, isDown } from '@/lib/templateReview';

const MOST = 500;

async function find(templateId) {
  if (!isDocId(templateId)) throw no('BAD_REQUEST', 'Choose a template');
  const snap = await adminDb.collection('pageTemplates').doc(templateId).get();
  if (!snap.exists) throw no('NOT_FOUND', 'That template is no longer there');
  return snap;
}

const DECISIONS = {
  approve: () => ({ moderationStatus: 'approved', isActive: true, reviewNotes: FieldValue.delete() }),
  'take-down': (template, { reason }) => {
    const reviewNotes = typeof reason === 'string' ? reason.trim().slice(0, 500) : '';
    if (!reviewNotes) throw no('BAD_REQUEST', 'Say why you are taking it down');
    return { moderationStatus: 'rejected', isActive: false, isFeatured: false, reviewNotes };
  },
  feature: (template) => {
    if (isDown(template)) throw no('BAD_REQUEST', 'Approve this template before you feature it');
    return { isFeatured: true };
  },
  unfeature: () => ({ isFeatured: false })
};

const answering = (failure, work) => async (request) => {
  const { user, response } = await requireAdmin(request);
  if (response) return response;
  try {
    return Response.json({ ok: true, ...(await work(request, user)) });
  } catch (error) {
    return error?.refusal ? refused(error) : platformFailure(failure, error);
  }
};
const chosen = (request) => new URL(request.url).searchParams.get('templateId');

// GET /api/admin/templates - every template other people can see, or that was taken down
// GET /api/admin/templates?templateId= - the words and addresses in one of them
export const GET = answering('The templates could not be loaded', async (request) => {
  const templateId = chosen(request);
  if (templateId !== null) return insideTemplate((await find(templateId)).data().jsonData);
  const { docs } = await adminDb.collection('pageTemplates').orderBy('createdAt', 'desc').limit(MOST).select(...REVIEW_FIELDS).get();
  return { templates: docs.map((doc) => forReview(doc.id, doc.data())).filter(Boolean) };
});

// PUT { templateId, action: approve | take-down | feature | unfeature, reason }
export const PUT = answering('That could not be saved', async (request, user) => {
  const { templateId, action, reason } = await readJson(request);
  if (!Object.hasOwn(DECISIONS, action)) throw no('BAD_REQUEST', 'Choose what to do with this template');
  const { ref, data } = await find(templateId).then((snap) => ({ ref: snap.ref, data: snap.data() }));
  await ref.update({ ...DECISIONS[action](data, { reason }), moderatedBy: user.uid, moderatedAt: FieldValue.serverTimestamp() });
});

// DELETE ?templateId= - for good, with its older versions
export const DELETE = answering('The template could not be deleted', async (request) => {
  await adminDb.recursiveDelete((await find(chosen(request))).ref);
});
