import { withSetting } from '@/lib/editorSettings';

it('changes one setting and leaves the settings it started from alone', () => {
  const defaults = { snap: { on: true, size: 10 }, theme: 'dark' };
  expect(withSetting(defaults, 'snap.on', false)).toEqual({ snap: { on: false, size: 10 }, theme: 'dark' });
  expect(withSetting(defaults, 'grid.color', 'red').grid).toEqual({ color: 'red' });
  expect(defaults).toEqual({ snap: { on: true, size: 10 }, theme: 'dark' });
});
