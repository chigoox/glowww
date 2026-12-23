// What a form on a page asks for, and whether an answer to it will do. The visitor's
// browser and the server both decide with this, from the page as it was saved.
import { answersOf, fieldsIn, isBlank, nameOfPart, optionsOf, problemsWith, senderOf, startingAnswers, startingValue } from '@/lib/formFields';

const input = (props, linkedNodes = {}) => ({ type: { resolvedName: 'FormInput' }, displayName: 'FormInput', props, nodes: [], linkedNodes });
const label = (text) => ({ type: { resolvedName: 'Text' }, displayName: 'Text', props: { text }, nodes: [], linkedNodes: {} });
const area = (nodes) => ({ type: { resolvedName: 'FormInputDropArea' }, displayName: 'InputDropArea', props: {}, nodes, linkedNodes: {} });
const form = (linkedNodes) => ({ type: { resolvedName: 'Form' }, displayName: 'Form', props: {}, nodes: [], linkedNodes });
const read = (nodes) => (id) => nodes[id];
const field = (more) => ({ id: 'f', label: 'Field', type: 'text', required: false, options: [], ...more });

describe('finding the fields', () => {
  it('lists them in order, with the words the visitor sees', () => {
    const nodes = {
      form: form({ form_drop_area: 'area' }), area: area(['a', 'b', 'c']),
      a: input({ inputType: 'text', labelText: 'Label', required: true }, { 'label-a': 'la' }), la: label('Your name *'),
      b: input({ inputType: 'email', labelText: 'Email' }),
      c: input({ inputType: 'select', labelText: 'Service', customOptions: [{ label: 'Skin fade', value: 'option1' }] })
    };
    expect(fieldsIn(read(nodes), 'form')).toEqual([
      { id: 'a', label: 'Your name', type: 'text', required: true, options: [] },
      { id: 'b', label: 'Email', type: 'email', required: false, options: [] },
      { id: 'c', label: 'Service', type: 'select', required: false, options: [{ label: 'Skin fade', value: 'option1' }] }
    ]);
  });

  it('finds them in a copied form, which keeps the name its first copy had', () => {
    const nodes = { copy: form({ original_drop_area: 'area' }), area: area(['a']), a: input({ labelText: 'Name' }) };
    expect(fieldsIn(read(nodes), 'copy').map(({ id }) => id)).toEqual(['a']);
  });

  it('ignores what a copied form left behind when it was started again', () => {
    const nodes = { form: form({ original_drop_area: 'left', form_drop_area: 'area' }), left: area(['x']), x: input({ labelText: 'Unseen', required: true }), area: area(['a']), a: input({ labelText: 'Name' }) };
    expect(fieldsIn(read(nodes), 'form').map(({ id }) => id)).toEqual(['a']);
  });

  it('looks inside boxes, and skips anything that is not a field', () => {
    const nodes = {
      form: form({ form_drop_area: 'area' }), area: area(['box', 'gone']),
      box: { type: { resolvedName: 'Box' }, displayName: 'Box', props: {}, nodes: ['a', 't'], linkedNodes: {} },
      a: input({ labelText: 'Name' }), t: label('Hello')
    };
    expect(fieldsIn(read(nodes), 'form').map(({ id }) => id)).toEqual(['a']);
  });

  it('leaves out passwords and files, which a form must not or cannot send, and fields switched off', () => {
    const nodes = {
      form: form({ form_drop_area: 'area' }), area: area(['p', 'f', 'd']),
      p: input({ inputType: 'password', required: true }), f: input({ inputType: 'file', required: true }), d: input({ disabled: true, required: true })
    };
    expect(fieldsIn(read(nodes), 'form')).toEqual([]);
  });

  it.each([['nothing there', {}], ['something else', { form: label('Hi') }], ['no fields yet', { form: form({}) }]])('finds none when there is %s', (_, nodes) => {
    expect(fieldsIn(read(nodes), 'form')).toEqual([]);
  });

  it('works on a page that loops back on itself', () => {
    const nodes = { form: form({ form_drop_area: 'area' }), area: area(['a', 'area']), a: input({ labelText: 'Name' }) };
    expect(fieldsIn(read(nodes), 'form')).toHaveLength(1);
  });
});

describe('checking the answers', () => {
  const says = (more, value) => problemsWith([field(more)], { f: value }).f;

  it('asks for what is required and missing', () => {
    expect(says({ required: true, label: 'Name' }, '   ')).toBe('Fill in this field');
    expect(says({ required: true }, undefined)).toBe('Fill in this field');
    expect(says({ required: true, type: 'select', options: [{ label: 'A', value: 'a' }] }, '')).toBe('Choose an option');
    expect(says({ required: true, type: 'checkbox' }, 'false')).toBe('Tick this box to carry on');
    expect(says({}, '')).toBeUndefined();
  });

  it("uses the owner's own words for a missing answer when they wrote some", () => {
    expect(says({ required: true, missing: 'We need this to call you back' }, '')).toBe('We need this to call you back');
  });

  it.each([['ann'], ['ann@'], ['ann@example'], ['a@b.co, c@d.co']])('turns away "%s" as an email address', (value) => {
    expect(says({ type: 'email' }, value)).toBe('Enter an email address, like name@example.com');
  });

  it('accepts a real address, with space around it', () => {
    expect(says({ type: 'email' }, ' ann@example.test ')).toBeUndefined();
  });

  it('only takes a choice that was offered', () => {
    const options = [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }];
    expect(says({ type: 'radio', options }, 'c')).toBe('Choose an option');
    expect(says({ type: 'multiselect', options }, 'a,c')).toBe('Choose an option');
    expect(says({ type: 'multiselect', options }, 'a,b')).toBeUndefined();
  });

  it('stops an answer that is too long to keep', () => {
    expect(says({ type: 'textarea' }, 'x'.repeat(5001))).toBe('Keep this under 5,000 characters');
  });

  it('does not trust what was sent to be words', () => {
    expect(says({ required: true }, { toString: 1 })).toBe('Fill in this field');
  });
});

describe('what the owner reads', () => {
  it('has the question and the answer in words, and nothing that was left empty', () => {
    const fields = [
      field({ id: 'n', label: 'Name' }), field({ id: 's', label: 'Service', type: 'select', options: [{ label: 'Skin fade', value: 'option1' }] }),
      field({ id: 'm', label: 'Extras', type: 'multiselect', options: [{ label: 'Beard', value: 'x' }, { label: 'Wash', value: 'y' }] }),
      field({ id: 'c', label: 'New here?', type: 'checkbox' }), field({ id: 'e', label: 'Anything else' })
    ];
    expect(answersOf(fields, { n: ' Bo ', s: 'option1', m: 'x,y', c: 'true', e: '', made: 'up' })).toEqual([
      { label: 'Name', type: 'text', value: 'Bo' }, { label: 'Service', type: 'select', value: 'Skin fade' },
      { label: 'Extras', type: 'multiselect', value: 'Beard, Wash' }, { label: 'New here?', type: 'checkbox', value: 'Yes' }
    ]);
  });

  it('says No for a box left unticked, which is an answer too', () => {
    expect(answersOf([field({ type: 'checkbox' })], {})).toEqual([{ label: 'Field', type: 'checkbox', value: 'No' }]);
  });

  it('takes several choices as a list, so a choice may have a comma in it', () => {
    const fields = [field({ type: 'multiselect', options: [{ label: 'Cut, wash', value: 'cut, wash' }, { label: 'Beard', value: 'beard' }] })];
    expect(problemsWith(fields, { f: ['cut, wash', 'beard'] })).toEqual({});
    expect(answersOf(fields, { f: ['cut, wash', 'beard'] })[0].value).toBe('Cut, wash, Beard');
    expect(answersOf(fields, { f: 'cut, wash' })[0].value).toBe('Cut, wash');
  });

  it('says who it is from', () => {
    const answers = [{ label: 'Full name', type: 'text', value: 'Bo Diaz' }, { label: 'Email', type: 'email', value: 'bo@example.test' }, { label: 'Mobile', type: 'tel', value: '555 1234' }];
    expect(senderOf(answers)).toEqual({ name: 'Bo Diaz', email: 'bo@example.test', phone: '555 1234' });
    expect(senderOf([{ label: 'Question', type: 'text', value: 'Hi' }])).toEqual({ name: '', email: '', phone: '' });
  });

  it('puts a first and last name back together, and does not take a business name for a person', () => {
    const typed = (label, value) => ({ label, type: 'text', value });
    expect(senderOf([typed('First name', 'Bo'), typed('Last name', 'Diaz')]).name).toBe('Bo Diaz');
    expect(senderOf([typed('Business name', 'Fade Room'), typed('Your name', 'Bo')]).name).toBe('Bo');
  });

  it('finds an email address typed into a plain field labelled as one', () => {
    expect(senderOf([{ label: 'Your email', type: 'text', value: 'bo@example.test' }]).email).toBe('bo@example.test');
    expect(senderOf([{ label: 'Your email', type: 'text', value: 'ask me later' }]).email).toBe('');
  });
});

it('knows a form nobody has filled in', () => {
  const fields = [field(), field({ id: 'c', type: 'checkbox' })];
  expect(isBlank(fields, { c: 'false' })).toBe(true);
  expect(isBlank(fields, { f: ' ' })).toBe(true);
  expect(isBlank(fields, { c: 'true' })).toBe(false);
  expect(isBlank(fields, { f: 'Hi' })).toBe(false);
});

it('starts a field with what the visitor can already see in it', () => {
  expect(startingValue({ inputType: 'range', rangeMin: 0, rangeMax: 10 })).toBe('5');
  expect(startingValue({ inputType: 'color' })).toBe('#000000');
  expect(startingValue({ inputType: 'text', inputValue: 'Hi' })).toBe('Hi');
  expect(startingValue({ inputType: 'text' })).toBe('');
});

it('writes dates and times out the way people say them', () => {
  const said = (type, value) => answersOf([field({ type })], { f: value })[0].value;
  expect(said('date', '2026-12-24')).toBe('Thursday, December 24, 2026');
  expect(said('time', '14:30')).toBe('2:30 PM');
  expect(said('datetime', '2026-12-24T09:05')).toBe('Thursday, December 24, 2026 at 9:05 AM');
  expect(said('datetime', '2026-12-24 09:05:00')).toBe('Thursday, December 24, 2026 at 9:05 AM');
  expect(said('month', '2026-12')).toBe('December 2026');
  expect(said('week', '2026-W52')).toBe('Week 52 of 2026');
  expect(said('date', 'next Friday')).toBe('next Friday');
});

it('fills in what a visitor left as it was', () => {
  const nodes = { a: input({ inputValue: 'Leeds' }), b: input({ inputType: 'range', rangeMin: 0, rangeMax: 10 }), c: input({}) };
  const fields = ['a', 'b', 'c'].map((id) => field({ id }));
  expect(startingAnswers(read(nodes), fields, { a: '', c: 'Hi' })).toEqual({ a: '', b: '5', c: 'Hi' });
});

it('finds the part of a copied block under the name its first copy gave it', () => {
  expect(nameOfPart({ form_drop_area: 'x', other_drop_area: 'y' }, 'form_drop_area', /_drop_area$/)).toBe('form_drop_area');
  expect(nameOfPart({ other_drop_area: 'y' }, 'form_drop_area', /_drop_area$/)).toBe('other_drop_area');
  expect(nameOfPart({ 'label-x': 'y' }, 'form_drop_area', /_drop_area$/)).toBe('form_drop_area');
  expect(nameOfPart(undefined, 'form_drop_area', /_drop_area$/)).toBe('form_drop_area');
});

describe('choices inside choices', () => {
  const cascaderOptions = [{ value: 'cut', label: 'Haircut', children: [{ value: 'fade', label: 'Fade' }] }, { value: 'shave', label: 'Shave' }];

  it('gives each choice the way to it', () => {
    expect(optionsOf({ inputType: 'cascader', cascaderOptions }).map(({ label, value, path }) => [label, value, path])).toEqual([
      ['Haircut', 'cut', ['cut']], ['Fade', 'fade', ['cut', 'fade']], ['Shave', 'shave', ['shave']]
    ]);
  });

  it('writes the whole way down for the owner', () => {
    const field = { id: 'a', label: 'Service', type: 'cascader', options: optionsOf({ inputType: 'cascader', cascaderOptions }) };
    expect(answersOf([field], { a: ['cut', 'fade'] })).toEqual([{ label: 'Service', type: 'cascader', value: 'Haircut, Fade' }]);
  });
});
