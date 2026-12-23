// A form on a page as a visitor's browser gets it, and as its owner sees it in the editor.
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { Editor, Frame } = require('@craftjs/core');

jest.mock('@/lib/firebase', () => ({ __esModule: true, auth: {}, db: {}, storage: {} }));
jest.mock('@/lib/auth', () => ({ __esModule: true }));

const { PagesProvider } = require('@/app/Components/utils/context/PagesContext');
const { MultiSelectProvider } = require('@/app/Components/utils/context/MultiSelectContext');
const { Form, FormInputDropArea } = require('@/app/Components/user/Advanced/Form');
const { FormInput } = require('@/app/Components/user/Input');
const { Text } = require('@/app/Components/user/Text/Text');
const { Box } = require('@/app/Components/user/Layout/Box');

const node = (name, props, more = {}) => ({ type: { resolvedName: name }, isCanvas: false, props, displayName: name, custom: {}, hidden: false, nodes: [], linkedNodes: {}, ...more });
const page = (form, fields = {}, area = 'form_drop_area') => ({
  ROOT: node('Box', {}, { isCanvas: true, nodes: ['form'] }),
  form: node('Form', form, { parent: 'ROOT', linkedNodes: { [area]: 'area' } }),
  area: node('FormInputDropArea', {}, { parent: 'form', isCanvas: true, displayName: 'InputDropArea', nodes: Object.keys(fields) }),
  ...Object.fromEntries(Object.entries(fields).map(([id, props]) => [id, node('FormInput', props, { parent: 'area' })]))
});

const show = (content, { editing = false } = {}) => renderToStaticMarkup(
  React.createElement(PagesProvider, null,
    React.createElement(Editor, { enabled: editing, resolver: { Box, Form, FormInput, FormInputDropArea, Text } },
      React.createElement(MultiSelectProvider, null, React.createElement(Frame, { data: JSON.stringify(content) }))))
);

const contact = page({ formTitle: 'Ask about a cut', formDescription: 'We reply the same day', submitButtonText: 'Send it' }, {
  who: { labelText: 'Your name', required: true, inputType: 'text' }, mail: { labelText: 'Email', inputType: 'email' }
});

it('shows a visitor the heading, the questions and a button that works', () => {
  const html = show(contact);
  expect(html).toMatch(/<h3[^>]*>Ask about a cut</);
  expect(html).toMatch(/We reply the same day/);
  expect(html).toMatch(/<label[^>]*id="field-who-label"[^>]*for="field-who"/);
  expect(html).toMatch(/<input[^>]*id="field-who"[^>]*type="text"/);
  expect(html).toMatch(/<input[^>]*id="field-mail"[^>]*type="email"/);
  expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Send it</);
  expect(html).not.toMatch(/<button[^>]*disabled/);
});

it('keeps the notes meant for the owner away from visitors', () => {
  for (const html of [show(contact), show(page({ formTitle: 'Hello' }))]) expect(html).not.toMatch(/[Dd]atabase|Drag|Drop|Fields:|⚙|inert/);
});

it('tells the owner where questions go while a form has none', () => {
  expect(show(page({ formTitle: 'Hello' }), { editing: true })).toMatch(/Drag an Input here/);
});

it('gives a new form a name, an email and a message to fill in', () => {
  const fresh = page({});
  delete fresh.area;
  fresh.form.linkedNodes = {};
  const html = show(fresh, { editing: true });
  expect(html.match(/id="field-[^"]+-label"/g)).toHaveLength(3);
  expect(html).toMatch(/type="email"/);
  expect(html).toMatch(/<textarea/);
});

it('keeps the questions of a form that was copied', () => {
  const html = show(page({ formTitle: 'Hello' }, { who: { labelText: 'Your name', inputType: 'text' } }, 'original_drop_area'));
  expect(html).toMatch(/id="field-who"/);
});

it('shows what is already filled in, and names a question whose words are hidden', () => {
  const html = show(page({}, { who: { showLabel: false, placeholder: 'Your name', inputType: 'text', inputValue: 'Ann' } }));
  expect(html).toMatch(/aria-label="Your name"/);
  expect(html).toMatch(/value="Ann"/);
});

it('has a send button with square corners when the form has them', () => {
  const corners = (borderRadius) => /<button[^>]*border-radius:([^;"]*)/.exec(show(page({ borderRadius })))?.[1];
  expect([corners('0px'), corners('24px'), corners('10%')]).toEqual(['min(6px, 0px)', 'min(6px, 24px)', undefined]);
});

it.each([['#dc143c', '#ffffff'], ['#ffe58f', '#171717']])('writes words that can be read on a %s button', (submitButtonColor, words) => {
  expect(show(page({ submitButtonColor }))).toMatch(new RegExp(`<button[^>]*style="[^"]*;color:${words}`));
});
