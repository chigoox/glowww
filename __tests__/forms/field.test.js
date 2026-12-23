// One question on a form, as the visitor's browser gets it.
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const Field = require('@/app/Components/user/form/Field').default;

const html = (props) => renderToStaticMarkup(React.createElement(Field, { id: 'q', labelledBy: 'q-label', value: '', onChange: () => {}, ...props }));

it.each([
  ['text', /<input[^>]*type="text"/], ['email', /<input[^>]*type="email"/], ['tel', /<input[^>]*type="tel"/], ['date', /<input[^>]*type="date"/],
  ['datetime', /<input[^>]*type="datetime-local"/], ['number', /<input[^>]*inputMode="decimal"/], ['textarea', /<textarea/], ['range', /<input[^>]*type="range"/],
  ['color', /<input[^>]*type="color"/]
])('asks a %s question with the control phones know', (type, control) => {
  expect(html({ type })).toMatch(control);
});

it.each(['text', 'textarea', 'select', 'radio', 'checkbox', 'switch', 'multiselect', 'rate', 'range', 'date'])('gives a %s question its name, and says when an answer needs fixing', (type) => {
  const shown = html({ type, options: [{ label: 'A', value: 'a' }], problem: 'Choose an option', required: true });
  expect(shown).toMatch(/aria-labelledby="q-label"/);
  expect(shown).toMatch(/aria-describedby="q-problem"/);
  expect(shown).toMatch(/aria-invalid="true"/);
  expect(shown).toMatch(/id="q-problem"[^>]*>Choose an option</);
});

it('says nothing about a problem when there is none', () => {
  expect(html({ type: 'text' })).not.toMatch(/aria-invalid|describedby|q-problem/);
});

it('offers the choices, and shows which are picked', () => {
  const options = [{ label: 'Skin fade', value: 'option1' }, { label: 'Beard trim', value: 'option2' }];
  expect(html({ type: 'select', options, value: 'option2' })).toMatch(/<option value="option2" selected="">Beard trim</);
  expect(html({ type: 'multiselect', options, value: ['option1'] }).match(/checked=""/g)).toHaveLength(1);
  expect(html({ type: 'multiselect', options, value: 'option1,option2' }).match(/checked=""/g)).toHaveLength(2);
  expect(html({ type: 'radio', options, value: 'option1' }).match(/checked=""/g)).toHaveLength(1);
});

it('can sit at zero', () => {
  expect(html({ type: 'range', min: 0, max: 100, value: '0' })).toMatch(/value="0"/);
  expect(html({ type: 'number', value: '0' })).toMatch(/value="0"/);
});

it("does not show a new block's filler to visitors", () => {
  expect(html({ type: 'text', placeholder: 'Enter value...' })).not.toMatch(/Enter value/);
  expect(html({ type: 'text', placeholder: 'e.g. Sam' })).toMatch(/placeholder="e.g. Sam"/);
});

it('offers a choice inside a choice with the way to it, so two alike can be told apart', () => {
  const options = [{ label: 'Haircut', value: 'cut', path: ['cut'] }, { label: 'Fade', value: 'fade', path: ['cut', 'fade'] }];
  const shown = html({ type: 'cascader', options, value: ['cut', 'fade'] });
  expect(shown).toMatch(/<option value="cut,fade" selected="">Haircut: Fade</);
  expect(shown).toMatch(/<option value="cut">Haircut</);
});
