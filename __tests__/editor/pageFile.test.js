// Pages kept on someone's computer: what "Download page" saves, and what "From a file" reads.
import pako from 'pako';
import { fileNameFor, pageFromFile } from '@/lib/pageFile';

const page = { ROOT: { type: { resolvedName: 'Root' }, props: {}, nodes: [] } };
const text = JSON.stringify(page);
const glow = btoa(String.fromCharCode(...pako.deflate(text)));

it.each([
  ['a downloaded page', JSON.stringify(page, null, 2)],
  ['an older .glow file', glow],
  ['one with space around it', `\n ${glow} \n`],
  ['one that was turned into text twice', JSON.stringify(text)]
])('reads %s', (_, contents) => {
  expect(JSON.parse(pageFromFile(contents))).toEqual(page);
});

it.each([
  ['nothing', ''], ['ordinary words', 'my page'], ['another kind of file', '{"name":"package"}'], ['a damaged .glow file', glow.slice(0, 20)]
])('gives nothing back for %s', (_, contents) => {
  expect(pageFromFile(contents)).toBeNull();
});

it('names the file after its page', () => {
  expect(['Home', 'About us!', '  Café  ', '???'].map(fileNameFor)).toEqual(['home.json', 'about-us.json', 'caf.json', 'page.json']);
});
