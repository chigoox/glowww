import { adminDb } from '@/lib/firebaseAdmin';
import { askForChanges, changesFrom } from '@/lib/pageRequest';
import { rateLimit } from '@/lib/rateLimit';
import { readJson, refuse, requireUser } from '@/lib/routeGuard';
import { planOf } from '@/lib/subscriptions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AN_HOUR = 40;

// Works out the changes behind something the owner typed. The editor makes them.
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const account = (await adminDb.collection('users').doc(user.uid).get()).data() || {};
  if (planOf(account).tier === 'free') return refuse('PLAN_NEEDED', 'Changes like that need the AI helper, which comes with the Pro and Business plans.');

  const wanted = askForChanges(await readJson(request));
  if (!wanted) return refuse('BAD_REQUEST', 'Say what you would like to change.');
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return Response.json({ ok: false, error: 'The AI helper isn’t switched on yet.' }, { status: 503 });
  const { error: tooMany } = await rateLimit({ keyParts: ['page-changes', user.uid], limit: AN_HOUR, windowMs: 60 * 60 * 1000 });
  if (tooMany) return refuse('RATE_LIMITED', 'You have used the AI helper a lot this hour. Please try again later.');

  let found = null;
  try {
    const { OpenAI } = await import('openai');
    found = changesFrom(await new OpenAI({ apiKey, timeout: 45_000 }).chat.completions.create({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', ...wanted }));
  } catch (error) {
    console.error('The AI helper failed', error);
  }
  if (!found) return Response.json({ ok: false, error: 'The AI helper couldn’t do that just now. Please try again.' }, { status: 502 });
  return Response.json({ ok: true, ...found });
}
