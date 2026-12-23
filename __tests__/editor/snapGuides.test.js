/**
 * Guides are worked out from the page being edited, and the snap shortcut
 * still works after opening a second page.
 */
const listeners = {};
const on = (type, run) => { (listeners[type] ||= []).push(run); };
const off = (type, run) => { listeners[type] = (listeners[type] || []).filter((one) => one !== run); };
const press = (key) => (listeners.keydown || []).forEach((run) => run({ key, target: { tagName: 'BODY' }, preventDefault() {} }));
const pageOf = (width, height, left = 0) => ({ isConnected: true, getBoundingClientRect: () => ({ left, top: 72, width, height }) });

let snap;
beforeEach(() => {
  Object.keys(listeners).forEach((type) => delete listeners[type]);
  global.window = { addEventListener: on, removeEventListener: off, dispatchEvent() {} };
  global.document = { addEventListener: on, removeEventListener: off };
  jest.resetModules();
  snap = require('@/app/Components/utils/grid/SnapGridSystem').default;
});
afterEach(() => { delete global.window; delete global.document; });

test('the edges are the page’s own, wherever it sits on the screen', () => {
  snap.initialize(pageOf(896, 2000, 272));
  expect(snap.canvasBounds).toMatchObject({ left: 0, top: 0, right: 896, bottom: 2000 });
});

test('the guides stay centred on the page when it gets narrower', () => {
  snap.initialize(pageOf(1440, 900));
  snap.updateCanvasSize(1440, 900);
  expect(snap.getVerticalGuidePositions().centerX).toBe(720);
  snap.updateCanvasSize(1168, 900);
  expect(snap.getVerticalGuidePositions().centerX).toBe(584);
});

test('one press of the shortcut toggles once, even after opening another page', () => {
  snap.initialize(pageOf(900, 900));
  snap.destroy();
  snap.initialize(pageOf(900, 900));
  const before = snap.gridVisible;
  press('g');
  expect(snap.gridVisible).toBe(!before);
});
