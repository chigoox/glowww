import { colorsOf } from '@/lib/pageColors';

const node = (props) => ({ data: { props } });
test('the colors a page uses, the most used first, each once however it was written', () => {
  expect(colorsOf({
    a: node({ color: '#DC143C', backgroundColor: 'transparent' }), b: node({ backgroundColor: '#dc143c', borderTopColor: '#111' }),
    c: node({ color: 'rgb(220, 20, 60)', width: '200px', buttonStyles: { color: '#0a0a0a' } }), d: node({ color: 'inherit', submitButtonColor: '#0a0a0a' })
  })).toEqual(['#dc143c', '#0a0a0a', '#111111']);
});
test('at most twelve', () => {
  const nodes = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i, node({ color: `#0000${String(i + 10)}` })]));
  expect(colorsOf(nodes)).toHaveLength(12);
});

test('a color every new block starts with was nobody’s choice', () => {
  const nodes = { a: { data: { name: 'Button', props: { backgroundColor: '#1890ff', color: '#ffeedd', textStyle: { color: '#123456' } } } } };
  expect(colorsOf(nodes, (name) => ({ Button: { backgroundColor: '#1890ff', color: '#ffffff' } })[name])).toEqual(['#ffeedd', '#123456']);
});
