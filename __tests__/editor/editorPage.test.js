import { cannotSave, editorPage, unknownBlocks } from '@/lib/editorPage';

const text = { type: { resolvedName: 'Text' }, props: { text: 'Hi' }, parent: 'ROOT' };

it('opens a new page as a blank one', () => {
  for (const nothing of [undefined, null, {}]) expect(editorPage(nothing).ROOT).toMatchObject({ type: { resolvedName: 'Root' }, isCanvas: true, nodes: [] });
});

it('fills in what an older page leaves out', () => {
  const page = editorPage({ ROOT: { type: { resolvedName: 'Root' }, props: { background: '#111', width: '900px' }, nodes: ['t'] }, t: text });
  expect(page.ROOT.props).toMatchObject({ background: '#111', width: '100%' });
  expect(page.t).toMatchObject({ props: { text: 'Hi' }, nodes: [], linkedNodes: {}, parent: 'ROOT' });
});

it('refuses a damaged page rather than showing it as blank', () => {
  for (const damaged of [{ t: text }, [], 'page', { ROOT: null }]) expect(() => editorPage(damaged)).toThrow();
});

it('says what to do when a page is too big to save', () => {
  const tooBig = Object.assign(new Error('The value of property "content" is longer than 1048487 bytes.'), { code: 'invalid-argument' });
  expect(cannotSave(tooBig)).toMatch(/too big/);
  expect(cannotSave(new Error('x'))).toMatch(/couldn’t be saved/i);
});

it('finds blocks the editor does not have, before trying to show them', () => {
  const page = editorPage({ ROOT: { type: { resolvedName: 'Root' }, nodes: ['a', 'b'] }, a: { type: { resolvedName: 'Text' } }, b: { type: { resolvedName: 'Confetti' } } });
  expect(unknownBlocks(page, ['Root', 'Text'])).toEqual(['Confetti']);
  expect(unknownBlocks(page, ['Root', 'Text', 'Confetti'])).toEqual([]);
});

it('drops mentions of blocks that are no longer there, which would stop the page opening', () => {
  const page = editorPage({ ROOT: { type: { resolvedName: 'Root' }, nodes: ['a', 'gone'] }, a: { ...text, linkedNodes: { inside: 'gone' } } });
  expect([page.ROOT.nodes, page.a.linkedNodes]).toEqual([['a'], {}]);
});
