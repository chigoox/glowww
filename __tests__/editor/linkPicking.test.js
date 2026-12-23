// A link in the editor, before anyone has picked it.
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Editor, Frame } = require('@craftjs/core');

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => '/Editor/site', useRouter: () => ({}), useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));

const { blocks } = require('@/app/Components/user/blocks');
const { MultiSelectProvider } = require('@/app/Components/utils/context/MultiSelectContext');
const { PagesProvider } = require('@/app/Components/utils/context/PagesContext');

const node = (resolvedName, props, more) => ({ type: { resolvedName }, isCanvas: false, props, displayName: resolvedName, custom: {}, parent: 'ROOT', nodes: [], linkedNodes: {}, hidden: false, ...more });
const page = { ROOT: node('Root', { canvas: true }, { isCanvas: true, parent: null, nodes: ['ours', 'theirs'] }), ours: node('Link', { text: 'Prices', href: '/prices' }), theirs: node('Link', { text: 'Book', href: '/book' }) };

const drawn = () => renderToStaticMarkup(
  React.createElement(PagesProvider, { pages: [], siteName: 'Fade Room' }, React.createElement(Editor, { enabled: true, resolver: blocks },
    React.createElement(MultiSelectProvider, null, React.createElement(Frame, { data: JSON.stringify(page) })))));
const linkOf = (html, id) => html.match(new RegExp(`<a [^>]*data-craft-id="${id}"[^>]*>`))[0];

beforeAll(() => { ['log', 'error', 'warn'].forEach((kind) => jest.spyOn(console, kind).mockImplementation(() => {})); });
afterEach(() => jest.restoreAllMocks());

test('a link nobody picked has no frame around it', () => {
  expect(linkOf(drawn(), 'ours')).not.toMatch(/outline|ring-/);
});
