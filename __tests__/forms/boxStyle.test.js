import { filledIn } from '@/lib/blockStyle';
import { NEW_FORM, boxStyle } from '@/app/Components/user/form/boxStyle';

const styled = (given) => boxStyle(filledIn(NEW_FORM, given), NEW_FORM);

test('a form stays where it was dropped', () => {
  expect(styled({ position: 'absolute', left: 40, top: 900 })).toMatchObject({ position: 'absolute', left: 40, top: 900 });
});

test('a form without a place of its own follows the page, and still holds what is drawn inside it', () => {
  expect(styled({}).position).toBe('relative');
  expect(styled({ position: 'static' }).position).toBe('relative');
});

test('one side can differ from the rest', () => {
  expect(styled({ padding: '24px', paddingTop: '8px' }).padding).toBe('8px 24px 24px 24px');
  expect(styled({ padding: '24px' }).padding).toBe('24px');
});

test('a setting that was never saved falls back to the one new forms start with', () => {
  expect(filledIn({ gap: 4, title: 'Hi' }, { gap: undefined, title: '' })).toEqual({ gap: 4, title: '' });
});
