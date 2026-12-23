import { wordsOn } from '@/lib/readable';

it.each([['#1890ff', '#ffffff'], ['#dc143c', '#ffffff'], ['#000', '#ffffff'], ['#ffe58f', '#171717'], ['#fff', '#171717'], ['rgb(255, 230, 140)', '#171717'], ['rgba(0,0,0,0.9)', '#ffffff']])(
  'on %s, writes in %s', (color, words) => { expect(wordsOn(color)).toBe(words); }
);

it.each(['tomato', 'var(--accent)', '', undefined])('keeps white on a color it cannot read, like %p', (color) => {
  expect(wordsOn(color)).toBe('#ffffff');
});
