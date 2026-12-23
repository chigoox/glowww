import { readDetails } from '@/lib/boox';
import { handOver } from '@/lib/pictures';
import { rateLimit } from '@/lib/rateLimit';
import { no, refuse, refused, requireUser } from '@/lib/routeGuard';

export const runtime = 'nodejs';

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
    const picture = await handOver(address);
    if (!picture) throw missing();
    return picture;
  } catch (error) {
    return refused(error);
  }
}
