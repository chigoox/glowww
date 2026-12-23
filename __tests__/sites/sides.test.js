// The Style panel saves spacing, borders and corners one side at a time.
const { sidesOf } = require('@/lib/blockSides');

test('one value for every side is left as it is', () => {
  expect(sidesOf({ padding: 8, margin: '5px 0', borderWidth: 1, borderStyle: 'solid', borderColor: '#fff', borderRadius: 6 })).toEqual({ padding: 8, margin: '5px 0', borderWidth: 1, borderStyle: 'solid', borderColor: '#fff', borderRadius: 6 });
});
test('a side of its own wins, the rest keep theirs', () => {
  expect(sidesOf({ padding: '8px 16px', paddingTop: '20px' })).toEqual({ padding: '20px 16px 8px 16px' });
  expect(sidesOf({ margin: 5, marginLeft: 0 })).toEqual({ margin: '5px 5px 5px 0px' });
  expect(sidesOf({ borderColor: 'rgb(1, 2, 3)', borderBottomColor: '#fff' })).toEqual({ borderColor: 'rgb(1, 2, 3) rgb(1, 2, 3) #fff rgb(1, 2, 3)' });
});
test('corners go round from the top left', () => {
  expect(sidesOf({ borderRadius: 6, borderTopRightRadius: '12px', borderBottomLeftRadius: 2 })).toEqual({ borderRadius: '6px 12px 6px 2px' });
});
test('a side with nothing for the rest to fall back on', () => {
  expect(sidesOf({ paddingLeft: 10, borderTopStyle: 'dotted', borderTopColor: '#fff' })).toEqual({ padding: '0px 0px 0px 10px', borderStyle: 'dotted none none none', borderColor: '#fff currentcolor currentcolor currentcolor' });
});
test('nothing set, nothing said', () => { expect(sidesOf({ padding: '', margin: undefined, paddingTop: '' })).toEqual({}); });
