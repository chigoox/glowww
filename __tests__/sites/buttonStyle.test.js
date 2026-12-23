const { buttonStyle, startsAs } = require('@/app/Components/user/Interactive/buttonStyle');
const look = (given) => buttonStyle({ ...startsAs, ...given });

test('a new button is as it always was', () => {
  expect(look({})).toMatchObject({ backgroundColor: '#1890ff', color: '#ffffff', padding: '8px 16px', margin: '5px 0', borderWidth: 1, borderStyle: 'solid', borderColor: '#1890ff', borderRadius: 6 });
});
test('a new colour does not leave the old one around the edge', () => {
  expect(look({ backgroundColor: '#dc143c' }).borderColor).toBe('transparent');
  expect(look({ background: 'linear-gradient(red, blue)' }).borderColor).toBe('transparent');
  expect(look({ backgroundColor: '#dc143c', borderColor: '#000000' }).borderColor).toBe('#000000');
});
test('every side of the border, the padding and the corners can be changed', () => {
  expect(look({ borderTopColor: '#000000', paddingLeft: '30px', borderTopLeftRadius: '20px' })).toMatchObject({ borderColor: '#000000 #1890ff #1890ff #1890ff', padding: '8px 16px 8px 30px', borderRadius: '20px 6px 6px 6px' });
});
test.each([['2px dashed #333333', 2, 'dashed', '#333333'], ['none', 0, 'none', 'currentcolor'], ['1px solid rgb(1, 2, 3)', 1, 'solid', 'rgb(1, 2, 3)']])('a border written in one go: %s', (border, width, style, color) => {
  const { borderWidth, borderStyle, borderColor } = look({ border });
  expect([parseFloat(borderWidth), borderStyle, borderColor]).toEqual([width, style, color]);
});
test('one background, so neither can wipe out the other', () => {
  expect(look({ backgroundColor: '#dc143c' })).not.toHaveProperty('background');
  expect(look({ background: '#111111', backgroundColor: '#dc143c' })).toMatchObject({ background: '#111111' });
  expect(look({ background: '#111111', backgroundColor: '#dc143c' })).not.toHaveProperty('backgroundColor');
});
test('hidden is hidden', () => { expect(look({ hidden: true }).visibility).toBe('hidden'); });
