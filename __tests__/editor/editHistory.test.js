import { startHistory, record } from '@/lib/editHistory';

const page = (parts) => JSON.stringify({ ROOT: { type: { resolvedName: 'Root' }, displayName: 'Root', props: {}, nodes: Object.keys(parts) }, ...parts });
const text = (words) => ({ type: { resolvedName: 'Text' }, displayName: 'Text', props: { text: words }, nodes: [] });
const words = ({ entries }) => entries.map((entry) => entry.did);

const one = page({ a: text('Hi') });
const two = page({ a: text('Hi'), b: text('Fades') });
const three = page({ a: text('Hello'), b: text('Fades') });

it('says what each edit did', () => {
  let history = startHistory(one);
  history = record(history, two);
  history = record(history, three);
  expect(words(history)).toEqual(['Opened the page', 'Added Text', 'Changed Text']);
});

it('says when something was removed or moved', () => {
  expect(words(record(startHistory(two), one))[1]).toBe('Removed Text');
  const a = text('A'); const b = text('B');
  expect(words(record(startHistory(page({ a, b })), page({ b, a })))[1]).toBe('Moved something');
});

it('follows undo and redo instead of listing them as edits', () => {
  let history = record(record(startHistory(one), two), three);
  history = record(history, two);
  expect(history.at).toBe(1);
  expect(history.entries).toHaveLength(3);
  expect(record(history, three).at).toBe(2);
});

it('forgets what was undone once there is a new edit', () => {
  const history = record(record(record(startHistory(one), two), one), three);
  expect(history.entries).toHaveLength(2);
  expect(history.at).toBe(1);
});

it('is unchanged when nothing changed', () => {
  const history = startHistory(one);
  expect(record(history, one)).toBe(history);
});

it('keeps only the most recent edits', () => {
  let history = startHistory(one);
  for (let n = 0; n < 150; n += 1) history = record(history, page({ a: text(`Hi ${n}`) }));
  expect(history.entries).toHaveLength(100);
  expect(history.at).toBe(99);
});
