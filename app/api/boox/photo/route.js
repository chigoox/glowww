import { readDetails } from '@/lib/boox';
import { rateLimit } from '@/lib/rateLimit';
import { no, refuse, refused, requireUser } from '@/lib/routeGuard';

export const runtime = 'nodejs';

const BIGGEST = 20 * 1024 * 1024;
const PICTURE = /^image\/(jpeg|png|webp|gif|avif)$/;

const missing = () => no('NOT_FOUND', 'That photo isn’t on Boox any more.');

// Hands over one of a business's photos on Boox, so the browser can keep its own copy of it.
// Two businesses that upload a file of the same name share it on Boox, so a link isn't safe to keep.
export async function GET(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const { error: tooMany } = await rateLimit({ keyParts: ['boox-photo', user.uid], limit: 120, windowMs: 60 * 1000 });
  if (tooMany) return refuse('RATE_LIMITED', 'That’s a lot of photos. Wait a minute, then try again.');
  try {
    const query = new URL(request.url).searchParams;
    const at = query.get('photo') || '';
    const details = query.get('business') && /^\d{1,2}$/.test(at) ? await readDetails(query.get('business')) : null;
    const address = details?.photos[Number(at)];
    if (!address) throw missing();
    const found = await fetch(address, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) }).catch((error) => {
      console.error('Could not get a photo from Boox:', error.message);
      throw missing();
    });
    const type = (found.headers.get('content-type') || '').split(';')[0];
    if (!found.ok || !PICTURE.test(type) || Number(found.headers.get('content-length')) > BIGGEST) throw missing();
    const picture = await found.arrayBuffer();
    if (picture.byteLength > BIGGEST) throw missing();
    return new Response(picture, { headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return refused(error);
  }
}
