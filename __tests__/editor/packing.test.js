// How a page is squeezed before it is saved, and opened again.
import { pack, unpack } from '@/lib/packing';

it('gives back what it was given', () => {
  expect(unpack(pack('{"words":"Café, 3 €"}'))).toBe('{"words":"Café, 3 €"}');
});

it('copes with a page that has a big picture pasted into it', () => {
  // Pictures barely squeeze, so this stays large all the way through.
  let seed = 7;
  const picture = Array.from({ length: 600_000 }, () => String.fromCharCode(33 + ((seed = (seed * 16807) % 2147483647) % 90))).join('');
  expect(unpack(pack(picture))).toBe(picture);
});
