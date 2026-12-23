import { readBusiness, readDetails } from '@/lib/boox';
import { booxNameIn } from '@/lib/booxAddress';
import { rateLimit } from '@/lib/rateLimit';
import { no, refuse, refused, requireUser } from '@/lib/routeGuard';

export const runtime = 'nodejs';

// Finds a business on Boox for somebody who is adding it to their website.
export async function GET(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;
  const typed = (new URL(request.url).searchParams.get('business') || '').trim();
  const business = booxNameIn(typed);
  if (!business) {
    return refuse('BAD_REQUEST', typed ? 'That isn’t a Boox link. Copy the link to your booking page and paste it here.' : 'Paste the link to your Boox booking page.');
  }
  const { error: tooMany } = await rateLimit({ keyParts: ['boox', user.uid], limit: 60, windowMs: 60 * 1000 });
  if (tooMany) return refuse('RATE_LIMITED', 'That’s a lot of tries. Wait a minute, then try again.');
  try {
    // Boox takes capitals literally. People, and the phones they type on, don't.
    for (const name of new Set([business, business.toLowerCase()])) {
      const shown = await readBusiness(name);
      if (!shown) continue;
      const { photos, ...details } = await readDetails(name);
      return Response.json({ ok: true, business: name, shown, details: { ...details, photos: photos.length } });
    }
    throw no('NOT_FOUND', `There’s no business called “${business}” on Boox. Copy the link to your booking page and paste it here.`);
  } catch (error) {
    return refused(error);
  }
}
