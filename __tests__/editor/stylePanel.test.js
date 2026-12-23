// Every control in the Style panel does something to the block it is shown for.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Editor, Frame } from '@craftjs/core';

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => '/', useRouter: () => ({}), useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));

import { blocks } from '@/app/Components/user/blocks';
import { MultiSelectProvider } from '@/app/Components/utils/context/MultiSelectContext';
import { CartProvider } from '@/contexts/CartContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { settingsFor } from '@/lib/stylePanel';

const something = (name) => ({
  fontFamily: 'Georgia', fontWeight: '900', lineHeight: '1.37', textAlign: 'right', textDecoration: 'line-through',
  flexDirection: 'row-reverse', flexWrap: 'wrap-reverse', justifyContent: 'space-around', alignItems: 'baseline',
  backgroundImage: 'url(https://x.test/p.png)', opacity: 0.37, boxShadow: '1px 2px 3px #abcdef', filter: 'blur(3px)', rotate: 37, scale: 1.4, position: 'absolute', zIndex: 37,
  display: 'grid', justifyItems: 'center', overflow: 'hidden', heading: 1, fontStyle: 'oblique', backgroundRepeat: 'space', id: 'prices'
}[name] ?? (/color$/i.test(name) ? '#abcdef' : /Style$/.test(name) ? 'dotted' : '137px'));

const node = (name, props) => ({ type: { resolvedName: name }, isCanvas: /^Root$|Box$|^Form$/.test(name), props, displayName: name, custom: {}, hidden: false, nodes: [], linkedNodes: {} });
// Nobody sees a booking block until it's connected to a business.
const CONNECTED = { shown: { name: 'Fade House', booking: 'https://boox.ed5enterprise.com/fadehouse/Booking', services: [{ name: 'Skin fade', price: '$45', time: '45 min', about: '', kind: '' }], addOns: [] } };
function draw(name, given = {}) {
  const block = { ...node(name, { ...blocks[name].craft.props, ...(name === 'Booking' && CONNECTED), ...given }) };
  const page = name === 'Root' ? { ROOT: block } : { ROOT: { ...node('Root', {}), nodes: ['it'] }, it: { ...block, parent: 'ROOT' } };
  return renderToStaticMarkup(
    <AuthProvider><CartProvider><Editor enabled={false} resolver={blocks}><MultiSelectProvider><Frame data={JSON.stringify(page)} /></MultiSelectProvider></Editor></CartProvider></AuthProvider>
  ).replace(/«[^»]*»/g, '');
}

let quiet;
beforeAll(() => { quiet = ['error', 'warn', 'log'].map((how) => jest.spyOn(console, how).mockImplementation(() => {})); });
afterAll(() => quiet.forEach((spy) => spy.mockRestore()));

const named = [...new Set(Object.values(blocks))].map((block) => Object.keys(blocks).filter((name) => blocks[name] === block).at(-1));
const offered = named.filter((name) => settingsFor(name).length);

test('there is something to change on every block people can add', () => {
  expect(offered).toEqual(expect.arrayContaining(['Root', 'Box', 'FlexBox', 'GridBox', 'Text', 'Paragraph', 'Button', 'Link', 'Image', 'Video', 'Carousel', 'NavBar', 'Form', 'FormInput', 'ShopFlexBox', 'Booking']));
});

test.each(offered)('%s: every control shows', (name) => {
  const plain = draw(name);
  expect(settingsFor(name).filter((setting) => draw(name, { [setting]: something(setting) }) === plain)).toEqual([]);
});
