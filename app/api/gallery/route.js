import { requireAuth } from '@/lib/apiAuth';
import { galleryFor, putOnPage } from '@/lib/gallery';
import { readJson, refused, requireUser } from '@/lib/routeGuard';

// GET /api/gallery - templates anyone can start from, best first, and your own when signed in
export async function GET(request) {
  try {
    const { user } = await requireAuth(request);
    return Response.json({ ok: true, templates: await galleryFor(user?.uid) });
  } catch (error) {
    console.error('Could not load the gallery:', error);
    return Response.json({ ok: false, error: 'The templates could not be loaded' }, { status: 500 });
  }
}

// POST /api/gallery { templateId } - what is on a template, to put on a page in the editor
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  try {
    const { templateId } = await readJson(request);
    return Response.json({ ok: true, page: JSON.stringify(await putOnPage(user.uid, templateId)) });
  } catch (error) {
    return refused(error);
  }
}
