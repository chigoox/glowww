// The fields of a form on a page, and what makes a good answer to each. Works on the
// page as it is saved, so the visitor's browser and the server come to the same view.
import { plain } from '@/lib/templatePage';

export const LONGEST = 5000;
const EMAIL = /^[^\s@,;|<>"]+@[^\s@,;|<>"]+\.[^\s@,;|<>"]+$/;
export const isEmail = (text) => EMAIL.test(text);

// A password must not arrive in a message, and a file cannot.
const NEVER_SENT = new Set(['password', 'file']);
const TICKS = new Set(['checkbox', 'switch']);
const MANY = new Set(['multiselect', 'transfer', 'cascader']);
// Every choice, with the choices inside it straight after. `path` is the way down to it.
const named = (list, above = []) => (list || []).flatMap(({ label, title, value, key, children }) => {
  const path = [...above, String(value ?? key)];
  return [{ label: String(label ?? title ?? value ?? key), value: path.at(-1), path }, ...named(children, path)];
});
const single = (list) => named(list).map(({ label, value }) => ({ label, value }));
const CHOICES = {
  select: ({ customOptions }) => single(customOptions),
  radio: ({ customOptions }) => single(customOptions),
  multiselect: ({ customOptions }) => single(customOptions),
  treeselect: ({ treeData }) => single(treeData),
  cascader: ({ cascaderOptions }) => named(cascaderOptions),
  transfer: ({ transferData }) => single(transferData)
};

// What a new block says until its owner writes something better.
export const UNWRITTEN = { label: 'Label', placeholder: 'Enter value...', missing: 'This field is required' };
export const written = (text, kind) => (typeof text === 'string' && text.trim() && text !== UNWRITTEN[kind] ? text.trim() : '');

export const optionsOf = (props) => CHOICES[props.inputType]?.(props) || [];

const typeOf = (node) => node?.type?.resolvedName;
const childrenOf = (node) => [...(node.nodes || []), ...Object.values(node.linkedNodes || {})];

// A block's own parts are kept under names made from its id. A copy has a new id but
// still holds the old names, so take the block's own name first, then any like it.
export const nameOfPart = (linkedNodes, own, like) => (
  linkedNodes?.[own] ? own : Object.keys(linkedNodes || {}).find((name) => like.test(name)) || own
);
export const areaName = (linkedNodes, formId) => nameOfPart(linkedNodes, `${formId}_drop_area`, /_drop_area$/);
export const labelName = (linkedNodes, fieldId) => nameOfPart(linkedNodes, `label-${fieldId}`, /^label-/);

function labelOf(read, id, { props, linkedNodes }) {
  const shown = props.showLabel === false ? '' : read(linkedNodes?.[labelName(linkedNodes, id)])?.props?.text;
  const label = plain(shown || '').replace(/\s*\*$/, '') || (props.showLabel === false && written(props.placeholder, 'placeholder')) || props.labelText || 'Answer';
  return String(label).slice(0, 200);
}

// `read(id)` gives a block of the page. Every field in the form, in the order shown.
export function fieldsIn(read, formId) {
  const form = read(formId);
  if (typeOf(form) !== 'Form') return [];
  const seen = new Set();
  const fields = [];
  const look = (id) => {
    const node = read(id);
    if (!node || seen.has(id)) return;
    seen.add(id);
    if (typeOf(node) !== 'FormInput') return childrenOf(node).forEach(look);
    const { inputType: type = 'text', required, disabled, readOnly, errorMessage } = node.props || {};
    if (NEVER_SENT.has(type) || disabled || readOnly) return;
    const missing = written(errorMessage, 'missing') || undefined;
    fields.push({ id, label: labelOf(read, id, { props: {}, ...node }), type, required: Boolean(required), options: optionsOf(node.props || {}), missing });
  };
  look(form.linkedNodes?.[areaName(form.linkedNodes, formId)]);
  return fields;
}

const text = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
// Several choices come as a list, or joined by commas in pages saved before that.
const picked = ({ type, options }, value) => {
  if (Array.isArray(value)) return value.map(text).filter(Boolean);
  const words = text(value);
  if (!words) return [];
  return MANY.has(type) && !options.some((option) => option.value === words) ? words.split(',').map((part) => part.trim()).filter(Boolean) : [words];
};
const isTicked = (value) => value === true || value === 'true';

function problemWith(field, value) {
  const { type, required, options, missing } = field;
  if (TICKS.has(type)) return required && !isTicked(value) ? missing || 'Tick this box to carry on' : null;
  const parts = picked(field, value);
  if (!parts.length) return required ? missing || (options.length ? 'Choose an option' : 'Fill in this field') : null;
  if (options.length && !parts.every((part) => options.some((option) => option.value === part))) return 'Choose an option';
  if (parts.join().length > LONGEST) return `Keep this under ${LONGEST.toLocaleString('en-US')} characters`;
  if (type === 'email' && !isEmail(parts[0])) return 'Enter an email address, like name@example.com';
  if (type === 'number' && Number.isNaN(Number(parts[0]))) return 'Enter a number';
  return null;
}

// { fieldId: what to do about it }, with nothing in it when the form can go.
export const problemsWith = (fields, values) => Object.fromEntries(
  fields.map((field) => [field.id, problemWith(field, values?.[field.id])]).filter(([, problem]) => problem)
);

export const isBlank = (fields, values) => !fields.some((field) => (
  TICKS.has(field.type) ? isTicked(values?.[field.id]) : picked(field, values?.[field.id]).length
));

// '2026-12-24' as people say it. Whatever isn't a date stays as it was typed.
const DAY = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
const HOUR = { hour: 'numeric', minute: '2-digit' };
const say = (moment, how) => {
  const date = new Date(`${moment}Z`);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString('en-US', { ...how, timeZone: 'UTC' }).replace(/\u202f/g, ' ');
};
const SPOKEN = {
  date: (value) => say(`${value}T00:00`, DAY),
  time: (value) => say(`2000-01-01T${value}`, HOUR),
  datetime: (value) => {
    const [day, time] = value.split(/[T ]/);
    const said = [say(`${day}T00:00`, DAY), say(`2000-01-01T${time}`, HOUR)];
    return said.every(Boolean) ? said.join(' at ') : null;
  },
  month: (value) => say(`${value}-01T00:00`, { year: 'numeric', month: 'long' }),
  week: (value) => value.replace(/^(\d{4})-W?0?(\d+)(st|nd|rd|th)?$/, 'Week $2 of $1')
};

// Questions and answers in words, for the owner. An unticked box is an answer too.
export const answersOf = (fields, values) => fields.flatMap((field) => {
  const { id, label, type, options } = field;
  if (TICKS.has(type)) return [{ label, type, value: isTicked(values?.[id]) ? 'Yes' : 'No' }];
  const words = picked(field, values?.[id]).map((part) => options.find((option) => option.value === part)?.label ?? part).join(', ');
  const value = SPOKEN[type]?.(words) || words;
  return value ? [{ label, type, value }] : [];
});

export function senderOf(answers) {
  const answered = (test) => answers.find(test)?.value || '';
  const called = (words) => answered(({ label, type }) => type === 'text' && words.test(label));
  const parts = [called(/\b(first|given) name\b/i), called(/\b(last|family|sur) ?name\b/i)].filter(Boolean);
  return {
    name: parts.join(' ') || called(/^name\b|\b(your|full|contact|customer|client) name\b/i),
    email: answered(({ label, type, value }) => (type === 'email' || /e-?mail/i.test(label)) && isEmail(value)),
    phone: answered(({ label, type }) => type === 'tel' || /\b(phone|mobile|cell)\b/i.test(label))
  };
}

// What a field holds before anyone touches it: whatever it already shows.
export function startingValue({ inputType, inputValue, rangeMin = 0, rangeMax = 100 }) {
  if (inputValue) return inputValue;
  if (inputType === 'range') return String((rangeMin + rangeMax) / 2);
  return inputType === 'color' ? '#000000' : '';
}

// Every answer as it stands, counting what was already filled in for the visitor.
export const startingAnswers = (read, fields, typed) => Object.fromEntries(
  fields.map(({ id }) => [id, typed[id] ?? startingValue(read(id).props || {})])
);
