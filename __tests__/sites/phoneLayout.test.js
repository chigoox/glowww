// Blocks put anywhere on a wide page, made ready to stack on a narrow screen.
import { phoneReady } from '@/lib/phoneLayout';

const block = (name, props = {}, more = {}) => ({ type: { resolvedName: name }, props, nodes: [], linkedNodes: {}, parent: 'ROOT', ...more });
const placed = (name, left, top, props = {}) => block(name, { position: 'absolute', left, top, ...props });
const page = (blocks, root = {}) => ({ ROOT: block('Root', {}, { isCanvas: true, parent: undefined, nodes: Object.keys(blocks), ...root }), ...blocks });
const classes = (nodes, id) => (nodes[id].props.className || '').split(' ').filter((name) => name && name !== 'site-block');

it('reads down the page, and across it where blocks sit side by side', () => {
  const ready = phoneReady(page({
    hours: placed('Text', 40, 620), about: placed('Text', 420, 310), photo: placed('Image', 40, 300), name: placed('Text', 60, 20)
  }));
  expect(ready.ROOT.nodes).toEqual(['name', 'photo', 'about', 'hours']);
});

it('leaves blocks that were not placed by hand where they are', () => {
  const ready = phoneReady(page({ menu: block('NavBar'), low: placed('Text', 0, 900), footer: block('Box'), high: placed('Text', 0, 100) }));
  expect(ready.ROOT.nodes).toEqual(['menu', 'high', 'footer', 'low']);
  expect(classes(ready, 'menu')).toEqual([]);
  expect(classes(ready, 'high')).toContain('site-placed');
});

it('keeps the same block on top when two overlap', () => {
  const before = page({ words: placed('Text', 0, 80), photo: placed('Image', 0, 60), badge: placed('Text', 0, 70, { zIndex: 5 }), under: placed('Box', 0, 90, { zIndex: 1 }) });
  const ready = phoneReady(before);
  expect(ready.ROOT.nodes).toEqual(['photo', 'badge', 'words', 'under']);
  const height = (id) => ready[id].props.zIndex;
  expect([height('words') < height('photo'), height('photo') < height('under'), height('under') < height('badge')]).toEqual([true, true, true]);
});

it('keeps a menu above everything, so its list of pages is never covered', () => {
  const ready = phoneReady(page({ menu: placed('NavBar', 0, 50), photo: placed('Image', 0, 0) }));
  expect(ready.menu.props.zIndex).toBeGreaterThan(ready.photo.props.zIndex);
});

it('does not touch the order of layers when the page was already in reading order', () => {
  const ready = phoneReady(page({ first: placed('Text', 0, 0, { zIndex: 3 }), second: placed('Text', 0, 200) }));
  expect(ready.first.props.zIndex).toBe(3);
  expect(ready.second.props.zIndex).toBeUndefined();
});

it('reads places given in percent, in pixels or as plain numbers', () => {
  const ready = phoneReady(page({ last: placed('Text', '10%', '80%'), middle: placed('Text', '10%', '40%'), first: placed('Text', '10%', '4.5%') }));
  expect(ready.ROOT.nodes).toEqual(['first', 'middle', 'last']);
  expect(phoneReady(page({ b: placed('Text', '20px', '300px'), a: placed('Text', 20, 90) })).ROOT.nodes).toEqual(['a', 'b']);
});

it('marks blocks that take a share of the page, pictures, and edge-to-edge blocks', () => {
  const ready = phoneReady(page({
    half: placed('Box', 0, 0, { width: '50%' }), photo: placed('Image', 10, 300, { width: 640, height: 480 }), banner: placed('Box', 0, 900, { width: '100%' }), note: placed('Text', 30, 1200, { width: 300, className: 'mine' })
  }));
  expect(classes(ready, 'half')).toEqual(['site-placed', 'site-placed-share']);
  expect(classes(ready, 'photo')).toEqual(['site-placed', 'site-placed-share', 'site-placed-picture']);
  expect(classes(ready, 'banner')).toEqual(['site-placed', 'site-placed-edge']);
  expect(classes(ready, 'note')).toEqual(['mine', 'site-placed', 'site-placed-share']);
});

it('lets a box grow around the blocks placed in it', () => {
  const nodes = page({ box: block('Box', { height: 300 }, { isCanvas: true, nodes: ['b', 'a'] }), empty: block('Box', { height: 200 }) });
  const ready = phoneReady({ ...nodes, a: { ...placed('Text', 0, 10), parent: 'box' }, b: { ...placed('Text', 0, 120), parent: 'box' } });
  expect(ready.box.nodes).toEqual(['a', 'b']);
  expect(classes(ready, 'box')).toEqual(['site-grows', 'site-stack']);
  expect(classes(ready, 'empty')).toEqual([]);
});

it('lets rows wrap and grids drop to fewer columns, with two for pictures', () => {
  const inside = (id, names) => Object.fromEntries(names.map((name, n) => [`${id}${n}`, { ...block(name), parent: id }]));
  const holder = (id, name, names, props = {}) => ({ [id]: block(name, props, { isCanvas: true, nodes: names.map((_, n) => `${id}${n}`) }), ...inside(id, names) });
  const ready = phoneReady(page({
    ...holder('row', 'FlexBox', ['Box', 'Box']), ...holder('column', 'FlexBox', ['Box', 'Box'], { flexDirection: 'column' }),
    ...holder('cards', 'GridBox', ['Box', 'Box', 'Box']), ...holder('gallery', 'GridBox', ['Image', 'Image', 'Image'])
  }));
  expect(classes(ready, 'row')).toEqual(['site-row']);
  expect(classes(ready, 'column')).toEqual([]);
  expect(classes(ready, 'cards')).toEqual(['site-grid']);
  expect(classes(ready, 'gallery')).toEqual(['site-grid', 'site-grid-pictures']);
});

it('gives back a new page and leaves the saved one alone', () => {
  const saved = page({ low: placed('Text', 0, 500), high: placed('Text', 0, 10) });
  const copy = JSON.parse(JSON.stringify(saved));
  phoneReady(saved);
  expect(saved).toEqual(copy);
});

it('gets through a page with missing or odd pieces', () => {
  const odd = page({ a: placed('Text', undefined, undefined), b: { type: 'div' }, c: placed('Text', 'auto', 'calc(10% + 4px)') });
  odd.ROOT.nodes.push('gone');
  expect(phoneReady(odd).ROOT.nodes.sort()).toEqual(['a', 'b', 'c', 'gone']);
  expect(phoneReady({})).toEqual({});
});

it('holds every block inside the screen, and leaves the page itself alone', () => {
  const ready = phoneReady(page({ wide: block('Box', { width: '1200px', className: 'hers' }), form: placed('Form', 0, 0) }));
  expect(ready.wide.props.className).toBe('hers site-block');
  expect(ready.form.props.className.split(' ')).toContain('site-block');
  expect(classes(ready, 'ROOT')).not.toContain('site-block');
  expect(ready.ROOT.props.className).not.toMatch('site-block');
});

it('fills the screen with anything nearly as wide as a phone, and leaves small things small', () => {
  const ready = phoneReady(page({
    words: placed('Text', 0, 0, { width: '16rem' }), photo: placed('Image', 0, 100, { width: 300 }), film: placed('Video', 0, 200, { width: '640px' }),
    logo: placed('Image', 0, 300, { width: 80 }), button: placed('Button', 0, 400, { width: 'auto' }), half: placed('Text', 0, 500, { width: '45%' })
  }));
  const wide = Object.keys(ready).filter((id) => classes(ready, id).includes('site-placed-share'));
  expect(wide.sort()).toEqual(['film', 'half', 'photo', 'words']);
});

it('runs a full-width block to both edges, unless it was given a widest size', () => {
  const ready = phoneReady(page({ banner: placed('Box', 0, 0, { width: '100%' }), form: placed('Form', 0, 300, { width: '100%', maxWidth: '600px' }), menu: placed('NavBar', 0, 0, { width: '100%', maxWidth: '100%' }) }));
  expect(classes(ready, 'banner')).toContain('site-placed-edge');
  expect(classes(ready, 'form')).toContain('site-placed-share');
  expect(classes(ready, 'form')).not.toContain('site-placed-edge');
  expect(classes(ready, 'menu')).toContain('site-placed-edge');
});

it('drops a sideways nudge that was only there to centre the block', () => {
  const ready = phoneReady(page({ centred: placed('Text', '50%', 0, { transform: 'translateX(-50%)' }), tilted: placed('Image', 0, 90, { transform: 'rotate(4deg)' }) }));
  expect(classes(ready, 'centred')).toContain('site-placed-nudged');
  expect(classes(ready, 'tilted')).not.toContain('site-placed-nudged');
});

it('lets boxes grow with what is in them, and stacks a row that was only holding placed blocks', () => {
  const nodes = page({
    hero: block('FlexBox', { height: '400px' }, { isCanvas: true, nodes: ['a', 'b'] }), card: block('Box', { height: 200 }, { isCanvas: true, nodes: ['c'] }), stripe: block('Box', { height: 12 }, { isCanvas: true })
  });
  const ready = phoneReady({ ...nodes, a: placed('Text', 0, 0), b: placed('Text', 200, 0), c: block('Text') });
  expect(classes(ready, 'hero')).toEqual(expect.arrayContaining(['site-grows', 'site-stack']));
  expect(classes(ready, 'card')).toEqual(['site-grows']);
  expect(classes(ready, 'stripe')).toEqual([]);
});

it('brings very large words down to a size a phone can hold', () => {
  const ready = phoneReady(page({ title: block('Text', { fontSize: 72 }), rem: block('Paragraph', { fontSize: '4rem' }), body: block('Text', { fontSize: '18px' }) }));
  expect([classes(ready, 'title'), classes(ready, 'rem'), classes(ready, 'body')]).toEqual([['site-big-words'], ['site-big-words'], []]);
});

it('lets very large short words stay larger on a phone, as long as each fits across it', () => {
  const marks = (text, props) => classes(phoneReady(page({ title: block('Text', { text, fontSize: 160, fontFamily: 'Archivo, Arial', ...props }) })), 'title');
  expect(marks('Iron Yard')).toEqual(['site-huge-words']);
  expect(marks('Featherstone')).toEqual(['site-big-words']);
  expect(marks('Barbershops', { fontFamily: 'Big Shoulders, Impact' })).toEqual(['site-huge-words']);
  expect(marks('Iron Yard', { fontSize: 60 })).toEqual(['site-big-words']);
});

it('keeps a menu against the top and sides of a phone', () => {
  const marks = (name) => phoneReady({
    ROOT: { type: { resolvedName: 'Root' }, props: {}, nodes: ['it'] },
    it: { type: { resolvedName: name }, props: { position: 'absolute', top: 0, left: 0, width: '100%' }, nodes: [] }
  }).it.props.className;
  expect(marks('NavBar')).toContain('site-placed-flush');
  expect(marks('Box')).not.toContain('site-placed-flush');
});

it('leaves no gap in a grid with an odd number of pictures', () => {
  const css = require('fs').readFileSync(require('path').join(process.cwd(), 'app/Components/user/phone.css'), 'utf8');
  expect(css).toMatch(/\.site-grid-pictures > :last-child:nth-child\(odd\) { grid-column: 1 \/ -1/);
});
