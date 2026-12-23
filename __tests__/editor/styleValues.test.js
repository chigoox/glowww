import { alignment, aligned, borderNow, columnsOf, cornersNow, drawnAs, gapNow, inUnit, linkName, pictureOf, setBorder, setColumns, setCorners, setGap, setPicture, setPlace, setSides, setSize, shared, sidesNow, size, sizeText, stacked } from '@/lib/styleValues';

describe('a size', () => {
  test.each([
    ['200px', 200, 'px'], [200, 200, 'px'], ['200', 200, 'px'], ['50%', 50, '%'], ['100vh', 100, 'vh'], ['100vw', 100, 'vw'],
    ['16rem', 256, 'px'], ['1.5em', 24, 'px'], ['auto', null, 'auto'], ['', null, 'auto'], [undefined, null, 'auto'], ['none', null, 'auto'], ['calc(100% - 4px)', null, 'auto']
  ])('%p reads as %p %p', (saved, amount, unit) => expect(size(saved)).toEqual({ amount, unit }));

  test('is written back with its unit', () => {
    expect(sizeText(200, 'px')).toBe('200px');
    expect(sizeText(50, '%')).toBe('50%');
    expect(sizeText(null, 'px')).toBe('auto');
    expect(sizeText(50, 'auto')).toBe('auto');
  });
});

describe('space on each side', () => {
  test('reads one value for all four, or two, or one side changed later', () => {
    expect(sidesNow({ padding: 8 }, 'padding')).toEqual([8, 8, 8, 8]);
    expect(sidesNow({ padding: '8px 16px' }, 'padding')).toEqual([8, 16, 8, 16]);
    expect(sidesNow({ padding: '8px 16px', paddingLeft: '2px' }, 'padding')).toEqual([8, 16, 8, 2]);
    expect(sidesNow({ margin: 'none' }, 'margin')).toEqual([0, 0, 0, 0]);
    expect(sidesNow({ margin: '0 auto' }, 'margin')).toEqual([0, null, 0, null]);
  });

  test('changes one side, or all of them', () => {
    expect(setSides('padding', 12)).toEqual({ paddingTop: '12px', paddingRight: '12px', paddingBottom: '12px', paddingLeft: '12px' });
    expect(setSides('margin', 5, 'Left')).toEqual({ marginLeft: '5px' });
  });

  test('corners work the same way', () => {
    expect(cornersNow({ borderRadius: 6 })).toEqual([6, 6, 6, 6]);
    expect(cornersNow({ borderRadius: 6, borderTopLeftRadius: '20px' })).toEqual([20, 6, 6, 6]);
    expect(setCorners(4)).toEqual({ borderTopLeftRadius: '4px', borderTopRightRadius: '4px', borderBottomRightRadius: '4px', borderBottomLeftRadius: '4px' });
    expect(setCorners(4, 'BottomLeft')).toEqual({ borderBottomLeftRadius: '4px' });
  });
});

describe('the border', () => {
  test('is read from whichever way it was saved', () => {
    expect(borderNow({ border: '2px dashed #333' })).toEqual({ widths: [2, 2, 2, 2], line: 'dashed', color: '#333' });
    expect(borderNow({ borderWidth: 3, borderStyle: 'solid', borderColor: '#f00', border: 'none' })).toEqual({ widths: [3, 3, 3, 3], line: 'solid', color: '#f00' });
    expect(borderNow({ borderBottom: '1px solid #e0e0e0', border: '' })).toEqual({ widths: [0, 0, 1, 0], line: 'solid', color: '#e0e0e0' });
    expect(borderNow({ border: '1px solid #111', borderTopWidth: '4px', borderTopColor: '#0f0' })).toEqual({ widths: [4, 1, 1, 1], line: 'solid', color: '#0f0' });
    expect(borderNow({})).toEqual({ widths: [0, 0, 0, 0], line: 'solid', color: '' });
  });

  test('a new thickness brings its line and color along, so it shows', () => {
    expect(setBorder({ borderStyle: 'none', borderColor: '#000000' }, { width: 2 })).toMatchObject({ borderTopWidth: '2px', borderLeftWidth: '2px', borderTopStyle: 'solid', borderTopColor: '#000000' });
    expect(setBorder({}, { width: 2, side: 'Bottom' })).toEqual({ borderBottomWidth: '2px', borderBottomStyle: 'solid', borderBottomColor: '#000000' });
  });

  test('a new color or line leaves the thickness of each side alone', () => {
    const color = setBorder({ border: '1px solid #111' }, { color: '#abc' });
    expect(color).toEqual({ borderTopColor: '#abc', borderRightColor: '#abc', borderBottomColor: '#abc', borderLeftColor: '#abc' });
    expect(setBorder({}, { line: 'dotted' })).toEqual({ borderTopStyle: 'dotted', borderRightStyle: 'dotted', borderBottomStyle: 'dotted', borderLeftStyle: 'dotted' });
  });
});

describe('how the blocks inside are arranged', () => {
  test('a plain box stacks them; a row puts them side by side', () => {
    expect(stacked({ display: 'block', flexDirection: 'row' })).toBe('down');
    expect(stacked({ display: 'flex', flexDirection: 'row' })).toBe('across');
    expect(stacked({ display: 'flex', flexDirection: 'column' })).toBe('down');
    expect(stacked({ display: 'grid' })).toBe('grid');
  });

  test('left to right and top to bottom mean the same thing in a row and in a stack', () => {
    expect(alignment({ display: 'flex', flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end' })).toEqual({ across: 'center', down: 'flex-end' });
    expect(alignment({ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-end' })).toEqual({ across: 'flex-end', down: 'center' });
    expect(aligned({ display: 'flex', flexDirection: 'column' }, { across: 'center' })).toEqual({ alignItems: 'center' });
    expect(aligned({ display: 'flex', flexDirection: 'row' }, { across: 'center' })).toEqual({ justifyContent: 'center' });
    expect(aligned({ display: 'grid' }, { across: 'center', down: 'flex-end' })).toEqual({ justifyItems: 'center', alignItems: 'flex-end' });
  });

  test('a plain box has to become a stack before aligning does anything', () => {
    expect(aligned({ display: 'block', flexDirection: 'row' }, { across: 'center' })).toEqual({ display: 'flex', flexDirection: 'column', alignItems: 'center' });
    expect(aligned({ display: 'block' }, { gap: '10px' })).toEqual({ display: 'flex', flexDirection: 'column', gap: '10px' });
  });

  test('turning a row into a stack keeps things where they sat', () => {
    const row = { display: 'flex', flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end' };
    const stack = { ...row, ...aligned(row, { stack: 'down' }) };
    expect(stack).toMatchObject({ display: 'flex', flexDirection: 'column' });
    expect(alignment(stack)).toEqual({ across: 'center', down: 'flex-end' });
  });

  test('a grid starts with two columns, and keeps its own if it has some', () => {
    expect(aligned({ display: 'block' }, { stack: 'grid' })).toMatchObject({ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' });
    expect(aligned({ display: 'block', gridTemplateColumns: '1fr 2fr' }, { stack: 'grid' })).not.toHaveProperty('gridTemplateColumns');
  });

  test('columns are counted however they were written', () => {
    expect(columnsOf({ gridTemplateColumns: 'repeat(3, 1fr)' })).toBe(3);
    expect(columnsOf({ gridTemplateColumns: '1fr minmax(0, 2fr) 100px' })).toBe(3);
    expect(columnsOf({ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' })).toBe(null);
    expect(columnsOf({})).toBe(1);
    expect(setColumns(4)).toEqual({ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' });
  });
});

test('a background picture is stored the way CSS wants it and read back as an address', () => {
  const saved = setPicture('https://x.test/a (1).png');
  expect(pictureOf(saved)).toBe('https://x.test/a (1).png');
  expect(saved).toMatchObject({ backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' });
  expect(pictureOf({ backgroundImage: 'url(https://x.test/a.png)' })).toBe('https://x.test/a.png');
  expect(pictureOf({ backgroundImage: 'linear-gradient(red, blue)' })).toBe('');
  expect(setPicture('')).toEqual({ backgroundImage: '' });
});

test('putting something back in line forgets where it was placed', () => {
  expect(setPlace('relative')).toEqual({ position: 'relative', left: '', top: '', right: '', bottom: '' });
  expect(setPlace('sticky')).toEqual({ position: 'sticky', left: '', top: 0, right: '', bottom: '' });
  expect(setPlace('absolute')).toEqual({ position: 'absolute' });
});

test('several blocks show what they have in common', () => {
  expect(shared([{ color: '#fff', padding: '8px' }, { color: '#fff', padding: '4px' }], (props) => props.color)).toBe('#fff');
  expect(shared([{ padding: '8px' }, { padding: '4px' }], (props) => props.padding)).toBe(undefined);
  expect(shared([{ padding: 8 }, { padding: '8px 8px' }], (props) => sidesNow(props, 'padding'))).toEqual([8, 8, 8, 8]);
});

test('named looks are recognised, and anything else is their own', () => {
  const looks = { none: 'none', soft: '0 2px 8px rgba(0,0,0,0.12)' };
  expect(drawnAs(looks, '')).toBe('none');
  expect(drawnAs(looks, undefined)).toBe('none');
  expect(drawnAs(looks, '0 2px 8px rgba(0, 0, 0, 0.12)')).toBe('soft');
  expect(drawnAs(looks, '9px 9px red')).toBe('own');
});

describe('changing a size', () => {
  test('a block can be made smaller than the smallest size it started with', () => {
    expect(setSize({ minWidth: '200px' }, 'width', 120, 'px')).toEqual({ width: '120px', minWidth: '120px' });
    expect(setSize({ minHeight: '10rem' }, 'height', 80, 'px')).toEqual({ height: '80px', minHeight: '80px' });
    expect(setSize({ minWidth: '200px' }, 'width', 300, 'px')).toEqual({ width: '300px' });
  });
  test('and larger than its largest', () => {
    expect(setSize({ maxWidth: '600px' }, 'width', 700, 'px')).toEqual({ width: '700px', maxWidth: '700px' });
    expect(setSize({ maxWidth: 'none' }, 'width', 700, 'px')).toEqual({ width: '700px' });
  });
  test('other units leave the limits alone', () => expect(setSize({ minWidth: '200px' }, 'width', 50, '%')).toEqual({ width: '50%' }));

  test('switching units keeps the size it has on screen', () => {
    const seen = { block: 300, around: 1200, screen: 800 };
    expect(inUnit('px', seen)).toBe(300);
    expect(inUnit('%', seen)).toBe(25);
    expect(inUnit('vh', seen)).toBe(38);
    expect(inUnit('%', { block: 300, around: 0, screen: 800 })).toBe(100);
    expect(inUnit('auto', seen)).toBe(null);
  });
});

test('the space between blocks is one number, whichever way it was saved', () => {
  expect(gapNow({ gap: 0, rowGap: 0, columnGap: 0 })).toBe(0);
  expect(gapNow({ gap: '12px', rowGap: 0 })).toBe(12);
  expect(gapNow({ gap: '12px', rowGap: '30px', columnGap: '30px' })).toBe(30);
  expect(setGap({ rowGap: '30px', columnGap: '30px' }, 8)).toEqual({ gap: '8px', rowGap: 0, columnGap: 0 });
  expect(setGap({}, 8)).toEqual({ gap: '8px' });
});

test('a name for links is something an address can hold', () => {
  expect(linkName('Our Prices!')).toBe('our-prices');
  expect(linkName('#prices')).toBe('prices');
  expect(linkName('Opening  hours & map ')).toBe('opening-hours-map-');
  expect(linkName('日本')).toBe('日本');
});
