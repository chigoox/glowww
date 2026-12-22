// Plain words for what the email records store.
const spoken = (value) => {
  const words = String(value || 'unknown').replace(/[._]+/g, ' ');
  return words[0].toUpperCase() + words.slice(1);
};

const STATUS = { queued: 'Sending', clicked: 'Link clicked', bounced: 'Not delivered', complaint: 'Marked as spam' };
const KIND = { custom: 'Written by you', 'custom.marketing': 'Marketing' };
const REASON = { manual: 'Added by you', unsubscribe: 'Unsubscribed', complaint: 'Marked an email as spam' };

const reader = (words) => (value) => (Object.hasOwn(words, value) ? words[value] : spoken(value));

export const emailStatus = reader(STATUS);
export const emailKind = reader(KIND);
export const unsubscribeReason = (reason) => (String(reason).startsWith('bounce_') ? 'Their address does not work' : reader(REASON)(reason));
