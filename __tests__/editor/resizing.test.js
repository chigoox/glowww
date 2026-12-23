const { meant, pulled, sizeToKeep } = require('@/lib/resizing');

const from = { left: 100, top: 50, width: 400, height: 200 };
const least = { width: 50, height: 20 };

describe('pulling a handle', () => {
  test('the bottom right corner changes both sizes and moves nothing', () => {
    expect(pulled({ edge: 'se', from, x: -60, y: 30, least })).toEqual({ left: 100, top: 50, width: 340, height: 230 });
  });

  test('the left edge keeps the right edge where it was', () => {
    expect(pulled({ edge: 'w', from, x: 60, y: 30, least })).toEqual({ left: 160, top: 50, width: 340, height: 200 });
  });

  test('the top edge keeps the bottom edge where it was', () => {
    expect(pulled({ edge: 'n', from, x: 5, y: -30, least })).toEqual({ left: 100, top: 20, width: 400, height: 230 });
  });

  test('a block never gets smaller than its smallest size', () => {
    expect(pulled({ edge: 'nw', from, x: 900, y: 900, least })).toEqual({ left: 450, top: 230, width: 50, height: 20 });
  });
});

describe('which edges were meant', () => {
  test('a corner pulled straight across leaves the height alone', () => {
    expect(meant({ edge: 'se', x: -60, y: 2 })).toBe('e');
    expect(meant({ edge: 'nw', x: 1, y: 40 })).toBe('n');
    expect(meant({ edge: 'sw', x: 12, y: -12 })).toBe('sw');
  });

  test('a shaky press on a handle changes nothing', () => {
    expect(meant({ edge: 'se', x: 3, y: -3 })).toBe('');
    expect(meant({ edge: 'e', x: 2, y: 80 })).toBe('');
  });
});

describe('what is kept when the handle is let go', () => {
  const parent = { left: 0, top: 0, width: 800, height: 1000 };
  const now = { left: 160, top: 100, width: 340, height: 230 };

  test('a side edge changes the width only, as a share of the page so it fits every screen', () => {
    expect(sizeToKeep({ edge: 'e', now, parent })).toEqual({ width: '42.5%' });
  });

  test('the bottom edge changes the height only', () => {
    expect(sizeToKeep({ edge: 's', now, parent })).toEqual({ height: '230px' });
  });

  test('a block in the flow of the page stays in it, whichever edge is pulled', () => {
    expect(sizeToKeep({ edge: 'nw', now, parent })).toEqual({ width: '42.5%', height: '230px' });
  });

  test('a freely placed block keeps its new place too', () => {
    expect(sizeToKeep({ edge: 'nw', now, parent, placed: true })).toEqual({ width: '42.5%', height: '23%', left: '20%', top: '10%' });
    expect(sizeToKeep({ edge: 'e', now, parent, placed: true })).toEqual({ width: '42.5%' });
  });

  test('space inside a block is not counted twice', () => {
    expect(sizeToKeep({ edge: 's', now, parent, inside: 40 })).toEqual({ height: '190px' });
    // A width given as a share already includes the space inside, and so does the height with it.
    expect(sizeToKeep({ edge: 'se', now, parent, inside: 40 })).toEqual({ width: '42.5%', height: '230px' });
    expect(sizeToKeep({ edge: 'e', now, parent, inside: 40, height: '190px' })).toEqual({ width: '42.5%', height: '230px' });
    expect(sizeToKeep({ edge: 'e', now, parent, inside: 40, height: 'auto' })).toEqual({ width: '42.5%' });
  });

  test('a page that has no size yet changes nothing', () => {
    expect(sizeToKeep({ edge: 'e', now, parent: { ...parent, width: 0 } })).toEqual({});
  });
});

test('lining up with other blocks always uses the size asked for now, not the one before', () => {
  const { snapGridSystem } = require('@/app/Components/utils/grid/SnapGridSystem');
  const ask = (width) => snapGridSystem.getResizeSnapPosition('a', 'e', { left: 0, top: 0, width, height: 40 }, width, 40).bounds.width;
  const [first, second] = [ask(5000), ask(6000)];
  expect(second - first).toBe(1000);
});
