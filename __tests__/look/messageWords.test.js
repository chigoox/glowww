import { previewOf, replyLink, whoFrom } from '@/lib/messageWords';

const answers = [
  { label: 'Your name', type: 'text', value: 'Ann Lee' },
  { label: 'Email', type: 'email', value: 'ann@example.com' },
  { label: 'Message', type: 'textarea', value: 'Do you cut\n\nkids’ hair on Sundays?' }
];
const message = { name: 'Ann Lee', email: 'ann@example.com', phone: '', siteName: 'Fade Room', formTitle: 'Send us a message', answers };

test('a message is from whoever its writer says they are', () => {
  expect(whoFrom(message)).toBe('Ann Lee');
  expect(whoFrom({ ...message, name: '' })).toBe('ann@example.com');
  expect(whoFrom({ name: '', email: '', phone: '555 0100' })).toBe('555 0100');
  expect(whoFrom({ name: '', email: '', phone: '' })).toBe('Someone who left no name');
});

test('the list shows what they wrote, on one line', () => {
  expect(previewOf(message)).toBe('Do you cut kids’ hair on Sundays?');
});

test('without a longer answer the list shows the rest, but not the name twice', () => {
  const short = [answers[0], answers[1], { label: 'Service', type: 'select', value: 'Fade' }, { label: 'Day', type: 'date', value: '2027-01-05' }];
  expect(previewOf({ ...message, answers: short })).toBe('Service: Fade, Day: 2027-01-05');
  expect(previewOf({ ...message, answers: answers.slice(0, 2) })).toBe('');
});

test('replying opens an email to them that says which site it is about', () => {
  expect(replyLink(message)).toBe('mailto:ann%40example.com?subject=Your%20message%20to%20Fade%20Room');
  expect(replyLink({ ...message, siteName: '' })).toBe('mailto:ann%40example.com?subject=Your%20message');
  expect(replyLink({ ...message, email: '' })).toBeNull();
});

test('an address cannot add anything of its own to that email', () => {
  expect(replyLink({ ...message, email: 'a@b.co?bcc=x@y.zz&body=hi' })).toBe('mailto:a%40b.co%3Fbcc%3Dx%40y.zz%26body%3Dhi?subject=Your%20message%20to%20Fade%20Room');
});
