import { placeFor, takeable } from '@/lib/blockPlaces';

const page = {
  ROOT: { displayName: 'Root', isCanvas: true, props: {}, linkedNodes: {} },
  box: { displayName: 'Box', isCanvas: true, props: {}, linkedNodes: {}, parent: 'ROOT' },
  words: { displayName: 'Text', props: {}, linkedNodes: {}, parent: 'box' },
  form: { displayName: 'Form', props: { canvas: true }, linkedNodes: { form_drop_area: 'area' }, parent: 'box' },
  area: { displayName: 'InputDropArea', isCanvas: true, props: {}, linkedNodes: {}, parent: 'form' },
  email: { displayName: 'FormInput', props: {}, linkedNodes: { 'label-email': 'label' }, parent: 'area' },
  label: { displayName: 'Text', props: {}, linkedNodes: {}, parent: 'email' }
};
const read = (id) => page[id];

test('a question goes on the form it was added from, wherever on it that was', () => {
  for (const start of ['form', 'area', 'email', 'label']) expect(placeFor(read, start, 'FormInput')).toBe('area');
});

test('a question has nowhere to go without a form', () => {
  for (const start of ['words', 'box', 'ROOT', 'gone']) expect(placeFor(read, start, 'FormInput')).toBeNull();
});

test('any other block goes in the nearest box, and never on a form, which would not show it', () => {
  expect(placeFor(read, 'words', 'Text')).toBe('box');
  for (const start of ['form', 'area', 'email', 'label']) expect(placeFor(read, start, 'Text')).toBe('box');
});

test('a block goes straight on the page when there is no box around', () => {
  for (const start of ['ROOT', 'gone', undefined]) expect(placeFor(read, start, 'Text')).toBe('ROOT');
});

describe('what the Delete key takes away', () => {
  test('the picked blocks, once each when one is inside another', () => {
    expect(takeable(read, ['words'])).toEqual(['words']);
    expect(takeable(read, ['words', 'form', 'email'])).toEqual(['words', 'form']);
    expect(takeable(read, ['email', 'box'])).toEqual(['box']);
  });

  test('a whole question when its label is picked, because the label cannot go alone', () => {
    expect(takeable(read, ['label'])).toEqual(['email']);
    expect(takeable(read, ['label', 'email'])).toEqual(['email']);
  });

  test('never the page, the inside of a form or something already gone', () => {
    expect(takeable(read, ['ROOT', 'area', 'gone'])).toEqual([]);
  });
});
