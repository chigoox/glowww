import { landsInLine } from '@/lib/dropping';

const page = (children, blocks) => ({
  ROOT: { data: { displayName: 'Root', props: {}, nodes: children, linkedNodes: {} } },
  ...Object.fromEntries(Object.entries(blocks).map(([id, { name = 'Box', parent = 'ROOT', nodes = [], ...props }]) => [id, { data: { displayName: name, props, parent, nodes, linkedNodes: {} } }])),
});

describe('where a dropped block lands', () => {
  it('takes its place among blocks that follow one another down the page', () => {
    const nodes = page(['top', 'new', 'prices'], { top: { position: 'relative' }, prices: {}, new: { name: 'Text' } });
    expect(landsInLine(nodes, 'new')).toBe(true);
  });

  it('floats where it was let go among blocks that float', () => {
    const nodes = page(['a', 'b', 'new'], { a: { position: 'absolute' }, b: { position: 'fixed' }, new: { name: 'Text' } });
    expect(landsInLine(nodes, 'new')).toBe(false);
  });

  it('looks at the blocks it was dropped among, not at the rest of the page', () => {
    const nodes = page(['top'], { top: { position: 'relative', nodes: ['a', 'new'] }, a: { parent: 'top', position: 'absolute' }, new: { name: 'Image', parent: 'top' } });
    expect(landsInLine(nodes, 'new')).toBe(false);
  });

  it('floats when it is the first thing on an empty page', () => {
    expect(landsInLine(page(['new'], { new: { name: 'Box' } }), 'new')).toBe(false);
  });

  it('is laid out by an empty row or grid it was dropped into', () => {
    const inside = (name) => page(['row'], { row: { name, nodes: ['new'] }, new: { name: 'Button', parent: 'row' } });
    expect(['FlexBox', 'GridBox', 'Box'].map((name) => landsInLine(inside(name), 'new'))).toEqual([true, true, false]);
  });

  it.each([['a menu', 'NavBar'], ['bookings', 'Booking'], ['a question in a form', 'FormInput']])('never floats %s', (_, name) => {
    expect(landsInLine(page(['a', 'new'], { a: { position: 'absolute' }, new: { name } }), 'new')).toBe(true);
  });

  it('leaves a block alone that was made to float', () => {
    const nodes = page(['top', 'badge'], { top: {}, badge: { name: 'Image', position: 'absolute' } });
    expect(landsInLine(nodes, 'badge')).toBe(false);
  });

  it('copes with a block that has gone', () => {
    expect(landsInLine(page([], {}), 'gone')).toBe(false);
  });
});
