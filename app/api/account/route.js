import { changeUsername, openAccount } from '@/lib/accounts';
import { readJson, refused, requireUser } from '@/lib/routeGuard';

export const runtime = 'nodejs';

// Opens an account for whoever just signed in. Safe to call again.
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  try {
    const { username, fullName } = await openAccount(user, await readJson(request));
    return Response.json({ ok: true, username, fullName });
  } catch (error) {
    return refused(error);
  }
}

export async function PATCH(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  try {
    return Response.json({ ok: true, username: await changeUsername(user.uid, (await readJson(request)).username) });
  } catch (error) {
    return refused(error);
  }
}
