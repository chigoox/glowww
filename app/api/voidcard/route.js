import { rateLimit } from '@/lib/rateLimit';
import { refuse, refused, requireUser } from '@/lib/routeGuard';
import { readCard } from '@/lib/voidcard';
import { cardNameIn } from '@/lib/voidcardAddress';

export const runtime = 'nodejs';

// Reads somebody's card so they can start a page from it.
export async function GET(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const card = cardNameIn(new URL(request.url).searchParams.get('card'));
  if (!card) return refuse('BAD_REQUEST', 'That isn’t a VoidCard link. Open your card, copy its link and paste it here.');
  const { error: tooMany } = await rateLimit({ keyParts: ['voidcard', user.uid], limit: 30, windowMs: 60 * 1000 });
  if (tooMany) return refuse('RATE_LIMITED', 'That’s a lot of tries. Wait a minute, then try again.');
  try {
    const { boox, details } = await readCard(card);
    return Response.json({ ok: true, card, boox, details: { ...details, photos: details.photos.length } });
  } catch (error) {
    return refused(error);
  }
}
