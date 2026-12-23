// Where VoidCard lives. Safe to use in the browser.
export const VOIDCARD_URL = (process.env.NEXT_PUBLIC_VOIDCARD_URL || 'https://vcard.ed5enterprise.com').replace(/\/+$/, '');
const HOSTS = [new URL(VOIDCARD_URL).host, 'vcard.ed5enterprise.com'];

export const cardPage = (card) => `${VOIDCARD_URL}/u/${card}`;

// Opens as a contact on a phone, ready to save. '' when that couldn't be a card.
export const contactFile = (card) => (card && cardNameIn(cardPage(card)) ? `${cardPage(card)}/vcard.vcf` : '');

// Whose card a link opens, or '' when it isn't a link to a card.
export function cardNameIn(typed) {
  const said = String(typed ?? '').trim();
  if (!said.includes('/')) return '';
  try {
    const { host, pathname } = new URL(/^https?:\/\//i.test(said) ? said : `https://${said}`);
    const [, , name] = /^\/(u|embed)\/([\w.-]+)\/?$/.exec(pathname) || [];
    return name && HOSTS.includes(host.toLowerCase()) ? name.toLowerCase() : '';
  } catch {
    return '';
  }
}

// Where the page builder asks our own server about a card.
export const cardAnswerAt = (link) => `/api/voidcard?card=${encodeURIComponent(link)}`;
