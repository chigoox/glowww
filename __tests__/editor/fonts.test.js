import { fontNow, fontOptions } from '@/lib/fonts';

test('a saved font is found on the list however it was written', () => {
  const values = fontOptions.map(({ value }) => value);
  expect(values).toContain(fontNow('Arial'));
  expect(fontNow('Arial')).toBe(fontNow('Arial, sans-serif'));
  expect(fontNow('"Times New Roman", serif')).toBe('Times New Roman, serif');
  expect(fontNow('Brush Script MT')).toBe(fontNow('Brush Script MT, cursive'));
});
test('one that is not on the list keeps its name, and none is none', () => {
  expect(fontNow('Roboto, sans-serif')).toBe('Roboto');
  expect([fontNow(''), fontNow(undefined), fontNow('inherit')]).toEqual([undefined, undefined, undefined]);
});
