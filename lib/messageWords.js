// How a message from a contact form reads in its owner's inbox.
export const whoFrom = ({ name, email, phone }) => name || email || phone || 'Someone who left no name';

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

// What they wrote, or everything short they answered besides who they are.
export function previewOf({ answers, email, phone }) {
  const longer = answers.find(({ type }) => type === 'textarea');
  if (longer) return oneLine(longer.value);
  const who = ({ label, type, value }) => value === email || value === phone || (type === 'text' && /\bname\b/i.test(label));
  return oneLine(answers.filter((answer) => !who(answer)).map(({ label, value }) => `${label}: ${value}`).join(', '));
}

export const replyLink = ({ email, siteName }) => (
  email ? `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Your message${siteName ? ` to ${siteName}` : ''}`)}` : null
);
