// Where the row of handles goes for a picked block: always on the part of the page you can see.
const { handleSpot } = require('@/lib/handleSpot');
const view = { top: 72, left: 272, right: 1168, bottom: 1000 };
const bar = { width: 130, height: 28 };
const block = (top, left, width, height) => ({ top, left, width, height });

test('sits above the block when there is room', () => {
  expect(handleSpot(block(300, 400, 200, 100), bar, view)).toEqual({ top: 264, left: 400 });
});
test('goes under a block at the top of the page, not behind the toolbar', () => {
  expect(handleSpot(block(74, 272, 896, 84), bar, view)).toEqual({ top: 166, left: 272 });
});
test('goes inside a block that is taller than the view', () => {
  expect(handleSpot(block(-200, 272, 896, 2000), bar, view)).toEqual({ top: 80, left: 280 });
});
test('stays inside the right edge', () => {
  expect(handleSpot(block(300, 1100, 60, 40), bar, view)).toEqual({ top: 264, left: 1038 });
});
test('stays inside the left edge', () => {
  expect(handleSpot(block(300, 100, 400, 40), bar, view)).toEqual({ top: 264, left: 272 });
});
test.each([['above', block(-300, 400, 200, 100)], ['below', block(1200, 400, 200, 100)]])('is put away when the block has scrolled out %s', (_, box) => {
  expect(handleSpot(box, bar, view)).toBeNull();
});
