import { addressOf } from '@/lib/accounts';
import { takeMessage } from '@/lib/messages';
import { readJson, refused } from '@/lib/routeGuard';

export const runtime = 'nodejs';

// POST { ownerId, siteId, pageId, formId, values: { fieldId: answer }, leaveEmpty }
// A visitor sends a form. Answers with `problems`, by field, when some need fixing.
export async function POST(request) {
  try {
    await takeMessage(await readJson(request), addressOf(request));
    return Response.json({ ok: true });
  } catch (error) {
    if (error.problems) return Response.json({ ok: false, error: error.message, code: error.code, problems: error.problems }, { status: 400 });
    return refused(error);
  }
}
