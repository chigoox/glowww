import { addressOf, slowDown, usernameStatus } from '@/lib/accounts';
import { refused } from '@/lib/routeGuard';

export const runtime = 'nodejs';

// Is this username free? Asked from the sign-up form, before there is a login.
export async function GET(request) {
  try {
    await slowDown('username', [addressOf(request)], 60, 5);
    return Response.json({ ok: true, ...await usernameStatus(new URL(request.url).searchParams.get('name')) });
  } catch (error) {
    return refused(error);
  }
}
