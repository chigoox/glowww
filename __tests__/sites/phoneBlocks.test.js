// Every block has to carry the mark that lets it stack on a phone, on the same
// element as its place on the page, or it stays cut off at the side.
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Editor, Frame } = require('@craftjs/core');

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));
jest.mock('next/navigation', () => ({ __esModule: true, usePathname: () => '/', useRouter: () => ({}), useParams: () => ({}), useSearchParams: () => new URLSearchParams() }));

const { PagesProvider } = require('@/app/Components/utils/context/PagesContext');
const { MultiSelectProvider } = require('@/app/Components/utils/context/MultiSelectContext');
const { AuthProvider } = require('@/contexts/AuthContext');
const { CartProvider } = require('@/contexts/CartContext');
const { phoneReady } = require('@/lib/phoneLayout');

const resolver = {
  Text: require('@/app/Components/user/Text/Text').Text, Paragraph: require('@/app/Components/user/Text/Paragraph').Paragraph,
  Button: require('@/app/Components/user/Interactive/Button').Button, Link: require('@/app/Components/user/Interactive/Link').Link,
  Image: require('@/app/Components/user/Media/Image').Image, Video: require('@/app/Components/user/Media/Video').Video, Carousel: require('@/app/Components/user/Media/Carousel').Carousel,
  Box: require('@/app/Components/user/Layout/Box').Box, FlexBox: require('@/app/Components/user/Layout/FlexBox').FlexBox, GridBox: require('@/app/Components/user/Layout/GridBox').GridBox,
  ShopFlexBox: require('@/app/Components/user/Advanced/ShopFlexBox').ShopFlexBox, Form: require('@/app/Components/user/Advanced/Form').Form, NavBar: require('@/app/Components/user/Nav/NavBar').NavBar
};
resolver.FormInputDropArea = require('@/app/Components/user/Advanced/Form').FormInputDropArea;
resolver.FormInput = require('@/app/Components/user/Input').FormInput;
const node = (name, props, more) => ({ type: { resolvedName: name }, isCanvas: false, props, displayName: name, custom: {}, hidden: false, nodes: [], linkedNodes: {}, ...more });

it.each(Object.keys(resolver).filter((name) => !name.startsWith('FormInput')))('%s can be moved out of its place on a phone', (name) => {
  const content = phoneReady({
    ROOT: node('Box', {}, { isCanvas: true, nodes: ['block'] }),
    block: node(name, { ...resolver[name].craft.props, position: 'absolute', left: 333, top: 44 }, { parent: 'ROOT' })
  });
  const html = renderToStaticMarkup([AuthProvider, CartProvider, PagesProvider].reduceRight((inside, Provider) => React.createElement(Provider, null, inside),
    React.createElement(Editor, { enabled: false, resolver }, React.createElement(MultiSelectProvider, null, React.createElement(Frame, { data: JSON.stringify(content) })))));
  const placed = html.match(/<[a-z0-9]+ [^>]*class="[^"]*\bsite-placed\b[^>]*>/g) || [];
  expect(placed).toHaveLength(1);
  expect(placed[0]).toMatch(/position:absolute/);
  // A menu always starts at the left edge.
  if (name !== 'NavBar') expect(placed[0]).toMatch(/left:333px/);
  // Everything but the shop's products is there from the start, for people on slow phones and for Google.
  expect(html).not.toMatch(/Loading(?! products)/);
});

const drawn = (name, props) => renderToStaticMarkup([AuthProvider, CartProvider, PagesProvider].reduceRight((inside, Provider) => React.createElement(Provider, null, inside),
  React.createElement(Editor, { enabled: false, resolver }, React.createElement(MultiSelectProvider, null, React.createElement(Frame, {
    data: JSON.stringify(phoneReady({ ROOT: node('Box', {}, { isCanvas: true, nodes: ['block'] }), block: node(name, props, { parent: 'ROOT' }) }))
  })))));

it('the phone size for large words reaches the element that sets their size', () => {
  const css = require('fs').readFileSync(require('path').join(process.cwd(), 'app/Components/user/phone.css'), 'utf8');
  for (const [fontSize, mark] of [['60px', 'site-big-words'], ['120px', 'site-huge-words']]) {
    const html = drawn('Text', { text: 'Hello', fontSize });
    expect(html).toMatch(new RegExp(`class="[^"]*\\b${mark}\\b.*<span style="[^"]*font-size:${fontSize}`));
    expect(css).toMatch(new RegExp(`\\.${mark},\\s*\\.${mark} span\\s*{[^}]*font-size:[^;}]*!important`));
  }
});

it('a link’s underline reaches its words', () => {
  expect(drawn('Link', { text: 'Directions', href: '/x', textDecoration: 'underline' })).toMatch(/<a [^>]*text-decoration:underline[^>]*><span style="[^"]*text-decoration:inherit/);
});
