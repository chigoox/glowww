import { endsPicking, startsBox } from '@/lib/picking';

// Something on screen that sits inside each of `inside`.
const on = (...inside) => ({ closest: (selector) => (selector.split(/,\s*/).some((one) => inside.includes(one)) ? {} : null) });
const press = (target, more) => ({ button: 0, ctrlKey: false, metaKey: false, target, ...more });
const PAGE = '.site-canvas';

test('a drag draws a selection box only when it starts on the page', () => {
  expect(startsBox(press(on(PAGE)))).toBe(true);
  expect(startsBox(press(on('[data-panel]')))).toBe(false); // a slider or the color square
  expect(startsBox(press(on(PAGE), { button: 2 }))).toBe(false);
});

test('and not while choosing words, pressing a control or moving what is picked', () => {
  for (const taken of ['[contenteditable]:not([contenteditable="false"])', 'button', 'input', 'select', 'textarea', '.multi-select-bounding-box', '.multi-selected-element']) {
    expect([taken, startsBox(press(on(PAGE, taken)))]).toEqual([taken, false]);
  }
});

test('an ordinary click on the page lets go of several picked blocks', () => {
  expect(endsPicking(press(on(PAGE)))).toBe(true);
  expect(endsPicking(press(on(PAGE), { ctrlKey: true }))).toBe(false);
  expect(endsPicking(press(on(PAGE), { metaKey: true }))).toBe(false);
  expect(endsPicking(press(on(PAGE), { button: 2 }))).toBe(false);
});

test('but styling, moving or resizing them does not', () => {
  for (const place of [['[data-panel]'], ['.ant-dropdown'], [PAGE, '.multi-select-bounding-box'], [PAGE, '.multi-selected-element'], [PAGE, '.pill-control'], [PAGE, '[title*="Resize"]']]) {
    expect([place, endsPicking(press(on(...place)))]).toEqual([place, false]);
  }
});

test('a press on something that is not an element is ignored', () => {
  expect([startsBox(press({})), endsPicking(press({}))]).toEqual([false, false]);
});
