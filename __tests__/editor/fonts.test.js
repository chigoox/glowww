import fs from 'fs';
import path from 'path';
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

// A font only looks the same for every visitor if we send it with the page.
describe('the fonts that come with a site', () => {
  const folder = path.join(process.cwd(), 'app/fonts');
  const css = fs.readFileSync(path.join(folder, 'fonts.css'), 'utf8');
  const sent = [...new Set([...css.matchAll(/font-family:\s*'([^']+)'/g)].map(([, name]) => name))];

  test('each one can be picked by its name', () => {
    expect(sent).toEqual(expect.arrayContaining(['Archivo', 'Big Shoulders', 'Bodoni Moda', 'Figtree', 'Grenze Gotisch']));
    for (const name of sent) expect(fontNow(name)).toMatch(new RegExp(`^${name}, `));
  });
  test('every file asked for is there, with the terms it may be used under', () => {
    const files = [...css.matchAll(/url\('?\.\/([^')]+)'?\)/g)].map(([, file]) => file);
    expect(files.length).toBeGreaterThanOrEqual(sent.length);
    for (const file of files) {
      expect(fs.readFileSync(path.join(folder, file)).subarray(0, 4).toString()).toBe('wOF2');
      expect(fs.readFileSync(path.join(folder, file.replace(/-latin.*$/, '-license.txt')), 'utf8')).toMatch(/Open Font License/);
    }
  });
});
