import { cardNameIn } from '@/lib/voidcardAddress';

test.each([
  ['https://vcard.ed5enterprise.com/u/tony', 'tony'],
  ['vcard.ed5enterprise.com/u/Tony?ref=qr', 'tony'],
  [' http://vcard.ed5enterprise.com/u/tony/ ', 'tony'],
  ['https://vcard.ed5enterprise.com/embed/tony', 'tony'],
  ['https://vcard.ed5enterprise.com/pricing', ''],
  ['https://vcard.ed5enterprise.com/u/', ''],
  ['https://vcard.ed5enterprise.com/u/..%2Fapi', ''],
  ['https://vcard.ed5enterprise.com/u/%', ''],
  ['https://boox.ed5enterprise.com/tony/Booking', ''],
  ['https://evil.example/u/tony', ''],
  ['tony', ''], ['', ''], [undefined, '']
])('the card in %s is “%s”', (typed, name) => {
  expect(cardNameIn(typed)).toBe(name);
});
