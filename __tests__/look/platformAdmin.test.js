import { ADMIN_TABS, adminTab, showing } from '@/lib/platformAdmin';
import { afterSignIn, keepReturn } from '@/lib/returnPath';

const people = [
  { uid: '1', username: 'ann', displayName: 'Ann Barber', email: 'ann@example.test', tier: 'pro' },
  { uid: '2', username: 'bob', displayName: null, email: 'bob@example.test', tier: 'free' }
];
const FIELDS = ['username', 'displayName', 'email'];

it('opens the tab in the address, or the first one', () => {
  expect(adminTab('?tab=people')).toBe('people');
  expect(adminTab('?tab=nonsense')).toBe(ADMIN_TABS[0].key);
  expect(adminTab('')).toBe('overview');
});

it('finds people by any part of what is known about them', () => {
  expect(showing(people, { words: ' BARBER ', fields: FIELDS }).map((p) => p.uid)).toEqual(['1']);
  expect(showing(people, { words: 'bob@', fields: FIELDS }).map((p) => p.uid)).toEqual(['2']);
  expect(showing(people, { words: '', fields: FIELDS })).toHaveLength(2);
});

it('narrows by plan as well, and an empty choice means all', () => {
  expect(showing(people, { words: 'example', fields: FIELDS, only: { tier: 'pro' } }).map((p) => p.uid)).toEqual(['1']);
  expect(showing(people, { fields: FIELDS, only: { tier: '' } })).toHaveLength(2);
});

it('takes people back to the page that asked them to sign in', () => {
  const at = (search) => afterSignIn({ search, origin: 'https://studio.test' });
  expect(at('?redirect=%2Fadmin%3Ftab%3Dpeople')).toBe('/admin?tab=people');
  expect(at('')).toBe('/dashboard');
  expect(at('?redirect=https%3A%2F%2Fevil.test%2Fx')).toBe('/dashboard');
  expect(at('?redirect=%2F%2Fevil.test')).toBe('/dashboard');
});

describe('keepReturn', () => {
  it('carries where someone was going from signing in to signing up', () => {
    const search = `?redirect=${encodeURIComponent('/dashboard?tab=templates&use=fade')}`;
    const link = keepReturn('/Signup', search);
    expect(afterSignIn({ search: link.slice(link.indexOf('?')), origin: 'https://site.studio' })).toBe('/dashboard?tab=templates&use=fade');
  });

  it('leaves the link alone when they were going nowhere', () => {
    expect(keepReturn('/Signup', '')).toBe('/Signup');
    expect(keepReturn('/Signup', '?utm=x')).toBe('/Signup');
  });
});

test('somebody signed out comes back to exactly where they were', () => {
  const { signInPath, afterSignIn } = require('@/lib/returnPath');
  const at = { pathname: '/Editor/site', search: '?site=a1&start=1' };
  expect(afterSignIn({ search: signInPath(at).split('?')[1], origin: 'https://studio.example' })).toBe('/Editor/site?site=a1&start=1');
  expect(signInPath(at)).toMatch(/^\/Login\?/);
});
