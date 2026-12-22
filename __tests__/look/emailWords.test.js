import { emailKind, emailStatus, unsubscribeReason } from '@/lib/emailWords';

test.each([
  ['queued', 'Sending'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['opened', 'Opened'], ['clicked', 'Link clicked'],
  ['bounced', 'Not delivered'], ['complaint', 'Marked as spam'], ['something_new', 'Something new'], [undefined, 'Unknown']
])('an email that is %s reads "%s"', (status, words) => {
  expect(emailStatus(status)).toBe(words);
});

test.each([['custom', 'Written by you'], ['custom.marketing', 'Marketing'], ['order.confirmation', 'Order confirmation'], [null, 'Unknown']])(
  'an email made from %s is "%s"', (key, words) => { expect(emailKind(key)).toBe(words); }
);

test.each([
  ['manual', 'Added by you'], ['unsubscribe', 'Unsubscribed'], ['complaint', 'Marked an email as spam'],
  ['bounce_hardbounce', 'Their address does not work'], ['', 'Unknown']
])('somebody on the list because of "%s" reads "%s"', (reason, words) => {
  expect(unsubscribeReason(reason)).toBe(words);
});
