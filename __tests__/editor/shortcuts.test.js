import { isTyping, shortcut } from '@/lib/shortcuts';

const page = { tagName: 'BODY' };
const press = (key, { target = page, ...held } = {}) => shortcut({ key, target, ...held });

it('knows each shortcut, on Windows and on a Mac', () => {
  expect([
    press('z', { ctrlKey: true }), press('z', { metaKey: true }), press('y', { ctrlKey: true }),
    press('Z', { ctrlKey: true, shiftKey: true }), press('Z', { metaKey: true, shiftKey: true }),
    press("'", { ctrlKey: true }), press(';', { metaKey: true }), press('g'), press('G', { shiftKey: true })
  ]).toEqual(['undo', 'undo', 'redo', 'redo', 'redo', 'grid', 'snap', 'grid', 'grid']);
});

it('leaves every other key alone', () => {
  expect([press('a'), press('g', { ctrlKey: true }), press('g', { altKey: true }), press('Escape'), press(undefined)]).toEqual([null, null, null, null, null]);
});

it('does nothing while someone is typing', () => {
  const places = [{ tagName: 'INPUT', type: 'text' }, { tagName: 'INPUT', type: 'search' }, { tagName: 'TEXTAREA' }, { tagName: 'DIV', isContentEditable: true }];
  expect(places.map((target) => [press('g', { target }), press('z', { target, ctrlKey: true })])).toEqual(places.map(() => [null, null]));
});

it('still works after ticking a box or moving a slider', () => {
  expect(['checkbox', 'range', 'color'].map((type) => press('z', { target: { tagName: 'INPUT', type }, ctrlKey: true }))).toEqual(['undo', 'undo', 'undo']);
});

it('says whether a key went into some text', () => {
  expect([isTyping({ target: { tagName: 'INPUT', type: 'number' } }), isTyping({ target: page }), isTyping({ target: null })]).toEqual([true, false, false]);
});

it('saves with Ctrl+S or Cmd+S even in the middle of typing', () => {
  const target = { tagName: 'DIV', isContentEditable: true };
  expect([press('s', { target, ctrlKey: true }), press('s', { metaKey: true }), press('s', { target }), press('s')]).toEqual(['save', 'save', null, null]);
});

it('leaves the picked block alone when a control in the Style panel has the focus', () => {
  const slider = { tagName: 'DIV', closest: (wanted) => (wanted.includes('[data-panel]') ? {} : null) };
  expect(press('Backspace', { target: slider })).toBe(null);
});

it('takes away the picked block with Delete or Backspace, but never from a box, a dialog or with Ctrl held', () => {
  const inDialog = { tagName: 'BUTTON', closest: (wanted) => (wanted.includes('[role="dialog"]') ? {} : null) };
  const button = { tagName: 'BUTTON', closest: () => null };
  expect([press('Delete'), press('Backspace'), press('Delete', { target: button })]).toEqual(['delete', 'delete', 'delete']);
  expect([press('Backspace', { target: { tagName: 'INPUT', type: 'text' } }), press('Delete', { target: inDialog }), press('Backspace', { ctrlKey: true }), press('Delete', { altKey: true })]).toEqual([null, null, null, null]);
});
