const { panelLook } = require('@/lib/panelLook');
const starts = { padding: '4px 8px', color: '#333333', scale: 1, rotate: 0 };

test('a block nobody restyled keeps the look it draws itself', () => {
  const drawn = { padding: '4px 8px', backgroundColor: 'red', opacity: 1 };
  expect(panelLook(drawn, starts, starts)).toEqual(drawn);
});
test('one side changed, the others as the block draws them', () => {
  expect(panelLook({ padding: '4px 8px', border: '1px solid #cccccc' }, { ...starts, paddingTop: '20px', borderLeftColor: '#000000' }, starts))
    .toEqual({ padding: '20px 8px 4px 8px', borderWidth: '1px', borderStyle: 'solid', borderColor: '#cccccc #cccccc #cccccc #000000' });
});
test('a line the block draws along one side stays when another side gets one', () => {
  expect(panelLook({ borderBottom: '1px solid #eeeeee' }, { borderLeftWidth: '2px', borderLeftColor: '#000000' }, {}))
    .toEqual({ borderWidth: '0px 0px 1px 2px', borderStyle: 'none none solid solid', borderColor: 'currentcolor currentcolor #eeeeee #000000' });
  expect(panelLook({ borderBottom: '1px solid #eeeeee' }, {}, {})).toEqual({ borderBottom: '1px solid #eeeeee' });
});
test('a border given a width shows without having to pick a line too', () => {
  expect(panelLook({ borderStyle: 'none', borderWidth: '0px' }, { borderTopWidth: '3px' }, {})).toMatchObject({ borderWidth: '3px 0px 0px 0px', borderStyle: 'solid none none none' });
});
test('what the block does not draw itself is added, unless it never changed', () => {
  expect(panelLook({}, { ...starts, filter: 'blur(2px)', opacity: 0.5 }, starts)).toEqual({ filter: 'blur(2px)', opacity: 0.5 });
  expect(panelLook({}, starts, starts)).toEqual({});
  expect(panelLook({}, { ...starts, color: '#ff0000' }, starts)).toEqual({ color: '#ff0000' });
});
test('turned and scaled', () => {
  expect(panelLook({}, { rotate: 12, scale: 1.5 }, {})).toEqual({ rotate: '12deg', scale: 1.5 });
  expect(panelLook({}, { rotate: 0, scale: 1 }, {})).toEqual({});
});
test('nothing empty is passed on: an empty background would wipe the color', () => {
  expect(panelLook({ backgroundColor: 'red', background: '', left: undefined }, {}, {})).toEqual({ backgroundColor: 'red' });
});
