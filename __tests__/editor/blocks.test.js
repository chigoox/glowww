// The editor, the preview and the published site all read the same pages, so they have
// to know the same blocks, under every name a page may have saved them by.
const { readFileSync } = require('fs');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Editor, Frame, useEditor } = require('@craftjs/core');

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => '/', useRouter: () => ({}), useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));

const { blocks } = require('@/app/Components/user/blocks');
const { MultiSelectProvider } = require('@/app/Components/utils/context/MultiSelectContext');
const node = (name, more) => ({ type: { resolvedName: name }, isCanvas: false, props: { text: 'Book a chair' }, displayName: name, custom: {}, hidden: false, nodes: [], linkedNodes: {}, ...more });

test.each(['Button', 'CraftButton'])('a button saved as %s is shown, and saved as a Button from then on', (name) => {
  let saved;
  const Keep = () => { saved = JSON.parse(useEditor().query.serialize()); return null; };
  const page = { ROOT: node('Root', { isCanvas: true, props: {}, nodes: ['book'] }), book: node(name, { parent: 'ROOT' }) };
  const show = (extra) => renderToStaticMarkup(React.createElement(Editor, { enabled: false, resolver: blocks }, React.createElement(MultiSelectProvider, null, React.createElement(Frame, { data: JSON.stringify(page) }), extra)));
  expect(show(React.createElement(Keep))).toContain('Book a chair');
  expect(saved.book.type.resolvedName).toBe('Button');
});

test.each(['app/Editor/site/page.jsx', 'app/Editor/page.js', 'app/Preview/[[...slug]]/page.jsx', 'app/u/[username]/[site]/[[...slug]]/page.jsx', 'app/u/[username]/[site]/[Previewpage]/page.js'])('%s uses the shared list', (file) => {
  expect(readFileSync(file, 'utf8')).toMatch(/resolver=\{blocks\}/);
});
