import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ useRouter: () => ({}), usePathname: () => '/', useSearchParams: () => new URLSearchParams() }));

import { StyleControls } from '@/app/Components/editor/StylePanel';

const ALL = ['arrange', 'text', 'background', 'size', 'space', 'border', 'effects', 'place', 'name'];
const page = { colors: () => [], seen: () => ({ block: 100, around: 100, screen: 100 }) };
const draw = (...blocks) => renderToStaticMarkup(<StyleControls blocks={blocks.map((block, i) => ({ id: String(i), custom: {}, props: {}, ...block }))} change={() => {}} page={page} opened={ALL} />);
const words = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const headings = (html) => [...html.matchAll(/<h3[^>]*><button[^>]*>([^<]+)/g)].map(([, title]) => title);

test('a see-through background says so, rather than showing black', () => {
  const html = draw({ name: 'Text', props: { color: '#dc143c', backgroundColor: 'transparent' } });
  expect(words(html)).toContain('|Background|Color|None|');
  expect(html).toContain('#dc143c');
});

test('blocks that hold words start with text, and boxes with their layout and background', () => {
  expect(headings(draw({ name: 'Text' })).slice(0, 2)).toEqual(['Text', 'Background']);
  const box = headings(draw({ name: 'Box' }));
  expect(box.slice(0, 3)).toEqual(['Layout', 'Background', 'Size']);
  expect(box).toContain('Text');
});

test('several blocks offer what they share, and say Mixed where they differ', () => {
  const html = draw({ name: 'Text', props: { fontSize: '40px', color: '#dc143c' } }, { name: 'Box', props: { fontSize: '16px', color: '#dc143c' } });
  expect(headings(html)).not.toContain('Layout');
  expect(headings(html)).not.toContain('Name for links');
  expect(html).toMatch(/<input[^>]*placeholder="Mixed"/);
  expect(html).toContain('#dc143c');
  expect(words(html)).toContain('2 blocks');
});

test('a question’s own settings are a click away, and a part of another block says where to look', () => {
  expect(words(draw({ name: 'FormInput' }))).toContain('EDIT');
  expect(words(draw({ name: 'ShopText' }))).toContain('takes its look from the one around it');
});

test('words can be made a heading, and a box cannot', () => {
  expect(words(draw({ name: 'Text', props: { heading: 1 } }))).toMatch(/\|Used as\|[^|]+\|Page heading\|/);
  expect(words(draw({ name: 'Text' }))).toMatch(/\|Used as\|[^|]+\|Plain words\|/);
  expect(words(draw({ name: 'Text' }, { name: 'Box' }))).not.toContain('Used as');
});
