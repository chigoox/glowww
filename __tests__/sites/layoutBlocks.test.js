// How boxes, rows and grids are drawn for visitors.
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Editor, Frame } = require('@craftjs/core');

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => '/' }));

const { MultiSelectProvider } = require('@/app/Components/utils/context/MultiSelectContext');
const resolver = {
  Root: require('@/app/Components/core/Root').Root, Box: require('@/app/Components/user/Layout/Box').Box,
  FlexBox: require('@/app/Components/user/Layout/FlexBox').FlexBox, GridBox: require('@/app/Components/user/Layout/GridBox').GridBox
};
const node = (name, props, more) => ({ type: { resolvedName: name }, isCanvas: true, props, displayName: name, custom: {}, hidden: false, nodes: [], linkedNodes: {}, ...more });

function styleOf(name, props) {
  const content = { ROOT: node('Root', resolver.Root.craft.props, { nodes: ['block'] }), block: node(name, { ...resolver[name].craft.props, ...props, className: 'the-block' }, { parent: 'ROOT' }) };
  const html = renderToStaticMarkup(React.createElement(Editor, { enabled: false, resolver }, React.createElement(MultiSelectProvider, null, React.createElement(Frame, { data: JSON.stringify(content) }))));
  const [tag] = html.match(/<[^>]*class="[^"]*the-block[^>]*>/);
  return Object.fromEntries(/style="([^"]*)"/.exec(tag)[1].split(';').map((rule) => rule.split(/:(.*)/).slice(0, 2)));
}

describe.each(['FlexBox', 'GridBox'])('the space between blocks in a %s', (name) => {
  test('is what its owner set', () => {
    const style = styleOf(name, { gap: 24 });
    expect(style.gap).toBe('24px');
    expect(style['row-gap']).toBeUndefined();
    expect(style['column-gap']).toBeUndefined();
  });
  test('can differ between rows and columns', () => {
    expect(styleOf(name, { gap: 24, columnGap: 8 })).toMatchObject({ gap: '24px', 'column-gap': '8px' });
  });
});

test.each(['Box', 'FlexBox', 'GridBox'])('a %s as wide as its place stays inside it, padding and all', (name) => {
  expect(styleOf(name, { width: '100%', padding: 20 })['box-sizing']).toBe('border-box');
  expect(styleOf(name, { width: 300, padding: 20 })['box-sizing']).toBe('content-box');
});

// What a visitor gets for one block, with whatever is saved on it.
const drawn = (name, props) => {
  const block = name === 'Text' ? require('@/app/Components/user/Text/Text').Text : resolver[name];
  const everything = { ...resolver, Text: require('@/app/Components/user/Text/Text').Text };
  const content = { ROOT: node('Root', resolver.Root.craft.props, { nodes: ['block'] }), block: node(name, { ...block.craft.props, ...props, className: 'the-block' }, { parent: 'ROOT' }) };
  const html = renderToStaticMarkup(React.createElement(Editor, { enabled: false, resolver: everything }, React.createElement(MultiSelectProvider, null, React.createElement(Frame, { data: JSON.stringify(content) }))));
  return { page: html, tag: html.match(/<[^>]*class="[^"]*the-block[^>]*>/)[0] };
};

test.each(['Text', 'Box', 'FlexBox', 'GridBox'])('the Tab key passes a %s by, as there is nothing in it to press', (name) => {
  expect(drawn(name).page).not.toMatch(/tabindex/i);
});

test('words can be a heading, which is how search engines and screen readers find their way', () => {
  expect(drawn('Text', { text: 'Fade & Co', heading: 1 }).tag).toMatch(/^<h1 /);
  expect(drawn('Text', { text: 'Prices', heading: 2 }).page).toMatch(/<h2 [^>]*>.*Prices.*<\/h2>/s);
  expect(drawn('Text', { text: 'Open late' }).tag).toMatch(/^<div /);
  expect(drawn('Text', { text: 'Open late', heading: 'script' }).tag).toMatch(/^<div /);
});

test('a heading holds only its words, not a paragraph', () => {
  expect(drawn('Text', { text: 'Prices', heading: 2 }).page).not.toMatch(/<h2[^>]*>\s*<(p|div)/);
});
