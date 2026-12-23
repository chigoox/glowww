import { contrast, legible, mix, wordsOn } from '@/lib/readable';

it.each([['#1890ff', '#ffffff'], ['#dc143c', '#ffffff'], ['#000', '#ffffff'], ['#ffe58f', '#171717'], ['#fff', '#171717'], ['rgb(255, 230, 140)', '#171717'], ['rgba(0,0,0,0.9)', '#ffffff']])(
  'on %s, writes in %s', (color, words) => { expect(wordsOn(color)).toBe(words); }
);

it.each(['tomato', 'var(--accent)', '', undefined])('keeps white on a color it cannot read, like %p', (color) => {
  expect(wordsOn(color)).toBe('#ffffff');
});

it('says how far apart two colors are, from 1 to 21', () => {
  expect(contrast('#000', '#ffffff')).toBeCloseTo(21, 1);
  expect(contrast('#dc143c', '#dc143c')).toBe(1);
  expect(contrast('#ffffff', '#777777')).toBeCloseTo(4.48, 2);
});

it('mixes some of one color into another', () => {
  expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  expect(mix('#c8102e', '#ffffff', 0)).toBe('#c8102e');
  expect(mix('#c8102e', '#fff', 1)).toBe('#ffffff');
});

it('moves a color only as far as it takes to be read', () => {
  expect(legible('#16305a', '#ffffff')).toBe('#16305a');
  const onWhite = legible('#ffd21f', '#ffffff');
  expect(contrast(onWhite, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  expect(contrast(onWhite, '#ffffff')).toBeLessThan(5.5);
  for (const behind of ['#000000', '#ffffff', '#757575', '#8a8a8a', '#ffd21f']) expect(contrast(legible('#808080', behind), behind)).toBeGreaterThanOrEqual(4.5);
});
