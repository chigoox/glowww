import { adminDb } from '@/lib/firebaseAdmin';
import { askForWords, wordsFrom } from '@/lib/pageWords';
import { rateLimit } from '@/lib/rateLimit';
import { readJson, refuse, requireUser } from '@/lib/routeGuard';
import { planOf } from '@/lib/subscriptions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AN_HOUR = 20;

// Words the introduction and About section of a page from what its owner said.
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const account = (await adminDb.collection('users').doc(user.uid).get()).data() || {};
  if (planOf(account).tier === 'free') return refuse('PLAN_NEEDED', 'The AI writer comes with the Pro and Business plans.');

  const wanted = askForWords(await readJson(request));
  if (!wanted) return refuse('BAD_REQUEST', 'Type your business name or a few notes about it first.');
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return Response.json({ ok: false, error: 'The AI writer isn’t switched on yet.' }, { status: 503 });
  const { error: tooMany } = await rateLimit({ keyParts: ['page-words', user.uid], limit: AN_HOUR, windowMs: 60 * 60 * 1000 });
  if (tooMany) return refuse('RATE_LIMITED', 'You have used the AI writer a lot this hour. Please try again later.');

  let words = null;
  try {
    const { OpenAI } = await import('openai');
    words = wordsFrom(await new OpenAI({ apiKey, timeout: 45_000 }).chat.completions.create({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', ...wanted }));
  } catch (error) {
    console.error('The AI writer failed', error);
  }
  if (!words) return Response.json({ ok: false, error: 'The AI writer couldn’t do that just now. Please try again.' }, { status: 502 });
  return Response.json({ ok: true, ...words });
}
