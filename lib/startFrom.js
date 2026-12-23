// Starts a page from a link somebody already has: their VoidCard, or their booking page on Boox.
import { booxAnswerAt, booxNameIn } from './booxAddress';
import { filledFrom, filledFromCard } from './pageDetails';
import { cardAnswerAt, cardNameIn } from './voidcardAddress';

const each = (count, addressOf) => Array.from({ length: count }, (_, at) => addressOf(at));

// Every network once, with the business's own address for it first.
const together = (business, card) => [...business, ...card.filter(({ label }) => !business.some((one) => one.label === label))];

// `ask` is askServer. Gives back what to change in the form, where to get the photos, and what
// went wrong if only part of it could be found.
export async function lookUp(typed, ask) {
  const isCard = Boolean(cardNameIn(typed));
  if (!isCard && !booxNameIn(typed)) throw new Error('That isn’t a VoidCard or Boox link. Copy the link to your card or your booking page and paste it here.');

  const card = isCard ? await ask('GET', cardAnswerAt(typed)) : null;
  let [business, trouble] = [null, ''];
  if (!card || card.boox) {
    try {
      business = await ask('GET', booxAnswerAt(card ? card.boox : typed));
    } catch (problem) {
      if (!card) throw problem;
      trouble = problem.message;
    }
  }

  if (business && card) business = { ...business, details: { ...business.details, links: together(business.details.links, card.details.links) } };

  return {
    card: card?.card || '',
    trouble,
    // A business says more about itself than the card of one person in it, so it goes first.
    changes(now, siteName) {
      const first = business ? filledFrom(business, now, siteName) : {};
      return card ? { ...first, ...filledFromCard(card, { ...now, ...first }, siteName) } : first;
    },
    photos: business?.details.photos || !card
      ? each(business.details.photos, (at) => `/api/boox/photo?business=${encodeURIComponent(business.business)}&photo=${at}`)
      : each(card.details.photos, (at) => `/api/voidcard/photo?card=${encodeURIComponent(card.card)}&photo=${at}`)
  };
}
