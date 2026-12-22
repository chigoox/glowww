import { addressOf, signInWithUsername } from '@/lib/accounts';
import { readJson, refused } from '@/lib/routeGuard';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    return Response.json({ ok: true, token: await signInWithUsername(await readJson(request), addressOf(request)) });
  } catch (error) {
    return refused(error);
  }
}
