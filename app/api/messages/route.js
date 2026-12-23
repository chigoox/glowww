import { deleteMessage, listMessages, markMessage, unreadCount } from '@/lib/messages';
import { readJson, refused, requireUser } from '@/lib/routeGuard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const LIMIT = { usual: 20, most: 50 };

// What visitors sent through the forms on your sites, newest first.
// GET ?folder=junk&limit=20&cursor=1699999999999
export async function GET(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const asked = new URL(request.url).searchParams;
  const limit = Math.min(Math.max(parseInt(asked.get('limit'), 10) || LIMIT.usual, 1), LIMIT.most);
  const [page, unread] = await Promise.all([
    listMessages(user.uid, { junk: asked.get('folder') === 'junk', limit, before: Number(asked.get('cursor')) || undefined }),
    unreadCount(user.uid)
  ]);
  return Response.json({ ok: true, ...page, unread });
}

const change = (work) => async (request) => {
  const { user, response } = await requireUser(request);
  if (response) return response;
  try {
    await work(user.uid, await readJson(request));
    return Response.json({ ok: true, unread: await unreadCount(user.uid) });
  } catch (error) {
    return refused(error);
  }
};

// PATCH { id, read } or { id, junk }, and DELETE { id }
export const PATCH = change(markMessage);
export const DELETE = change((uid, { id }) => deleteMessage(uid, id));
