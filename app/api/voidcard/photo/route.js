import { handOver } from '@/lib/pictures';
import { rateLimit } from '@/lib/rateLimit';
import { no, refuse, refused, requireUser } from '@/lib/routeGuard';
import { readCard } from '@/lib/voidcard';
import { cardNameIn, cardPage } from '@/lib/voidcardAddress';

export const runtime = 'nodejs';

// Hands over one of a card's photos, so the browser can keep its own copy of it.
export async function GET(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const { error: tooMany } = await rateLimit({ keyParts: ['voidcard-photo', user.uid], limit: 120, windowMs: 60 * 1000 });
  if (tooMany) return refuse('RATE_LIMITED', 'That’s a lot of photos. Wait a minute, then try again.');
  try {
    const query = new URL(request.url).searchParams;
    const at = query.get('photo') || '';
    const card = cardNameIn(cardPage(query.get('card')));
    const address = card && /^\d{1,2}$/.test(at) ? (await readCard(card)).details.photos[Number(at)] : '';
    const picture = address && (await handOver(address));
    if (!picture) throw no('NOT_FOUND', 'That photo isn’t on the card any more.');
    return picture;
  } catch (error) {
    return refused(error);
  }
}
