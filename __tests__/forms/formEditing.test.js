// What the owner types into a field's settings, and what the field keeps.
import { asLines, asQuestion, choicesFrom } from '@/lib/formEditing';

describe('choices, one to a line', () => {
  it('reads them back the way they were written', () => {
    const choices = choicesFrom('Skin fade\nBeard trim\n', []);
    expect(choices).toEqual([{ label: 'Skin fade', value: 'Skin fade' }, { label: 'Beard trim', value: 'Beard trim' }]);
    expect(asLines(choices)).toBe('Skin fade\nBeard trim');
  });

  it('keeps what a saved choice already sends when its words stay the same', () => {
    expect(choicesFrom('Beard trim\nSkin fade', [{ label: 'Skin fade', value: 'option1' }])).toEqual([
      { label: 'Beard trim', value: 'Beard trim' }, { label: 'Skin fade', value: 'option1' }
    ]);
  });

  it('drops blank lines and repeats', () => {
    expect(choicesFrom('A\n\n  A  \n B', []).map(({ label }) => label)).toEqual(['A', 'B']);
  });

  it('never gives two choices the same answer', () => {
    const values = choicesFrom('option1\nSkin fade', [{ label: 'Skin fade', value: 'option1' }]).map(({ value }) => value);
    expect(new Set(values).size).toBe(2);
  });
});

it('marks a question that must be answered, once', () => {
  expect(asQuestion('Your name', true)).toBe('Your name *');
  expect(asQuestion('Your name *', true)).toBe('Your name *');
  expect(asQuestion('Your name *', false)).toBe('Your name');
  expect(asQuestion('Your name', false)).toBe('Your name');
});
