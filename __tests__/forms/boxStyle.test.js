import { boxStyle, filledIn } from '@/app/Components/user/form/boxStyle';

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => '/', useRouter: () => ({}), useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));
const { Form } = require('@/app/Components/user/Advanced/Form');

const styled = (given) => boxStyle(filledIn(Form.craft.props, given), Form.craft.props);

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
