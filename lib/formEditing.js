// How the settings of a form's fields read and write what the owner types.

// One choice to a line. A choice that is still there keeps the answer it already sends.
export function choicesFrom(text, before) {
  const lines = [...new Set(text.split('\n').map((line) => line.trim()).filter(Boolean))];
  const known = new Map(before.map(({ label, value }) => [label, value]));
  const taken = new Set(lines.filter((line) => known.has(line)).map((line) => known.get(line)));
  return lines.map((label) => {
    if (known.has(label)) return { label, value: known.get(label) };
    let value = label;
    while (taken.has(value)) value += ' ';
    taken.add(value);
    return { label, value };
  });
}

export const asLines = (choices) => choices.map(({ label }) => label).join('\n');

// A question that needs an answer ends in a star.
export const asQuestion = (text, required) => `${text.replace(/\s*\*$/, '')}${required ? ' *' : ''}`;
