import { autosaver } from '@/lib/autosave';

let page; let store; let shown; let broken; let slow;
const make = () => autosaver({
  read: () => page,
  save: async (id, content) => {
    if (slow) await slow;
    if (broken) throw broken;
    store.push([id, content]);
  },
  show: (state) => shown.push(state)
});

beforeEach(() => { jest.useFakeTimers(); page = 'a'; store = []; shown = []; broken = null; slow = null; });
afterEach(() => jest.useRealTimers());

const later = (ms) => jest.advanceTimersByTimeAsync(ms);

it('saves the latest edit once things go quiet', async () => {
  const saver = make(); saver.opened('home');
  page = 'ab'; saver.edited(); await later(2000);
  page = 'abc'; saver.edited(); await later(2000);
  expect(store).toEqual([]);
  await later(1000);
  expect(store).toEqual([['home', 'abc']]);
  expect(shown.at(-1)).toBe('saved');
});

it('leaves a page alone when nothing on it changed', async () => {
  const saver = make(); saver.opened('home');
  saver.edited(); await later(9000);
  page = 'ab'; saver.edited(); page = 'a'; await later(9000);
  expect(store).toEqual([]);
  expect(saver.waiting()).toBe(false);
});

it('tries again after a save fails', async () => {
  const saver = make(); saver.opened('home');
  broken = new Error('offline'); page = 'ab'; saver.edited(); await later(3000);
  expect(shown.at(-1)).toBe('failed');
  expect(saver.waiting()).toBe(true);
  broken = null; await later(15000);
  expect(store).toEqual([['home', 'ab']]);
  expect(shown.at(-1)).toBe('saved');
});

it('keeps an edit made while the last one was being saved', async () => {
  const saver = make(); saver.opened('home');
  let done; slow = new Promise((resolve) => { done = resolve; });
  page = 'ab'; saver.edited(); await later(3000);
  page = 'abc'; saver.edited(); done(); await later(0);
  expect(store).toEqual([['home', 'ab']]);
  expect(saver.waiting()).toBe(true);
  await later(3000);
  expect(store).toEqual([['home', 'ab'], ['home', 'abc']]);
});

it('saves everything straight away when asked, before moving to another page', async () => {
  const saver = make(); saver.opened('home');
  let done; slow = new Promise((resolve) => { done = resolve; });
  page = 'ab'; const asked = saver.saveNow();
  page = 'abc'; done();
  expect(await asked).toBe(true);
  expect(store).toEqual([['home', 'ab'], ['home', 'abc']]);
  page = 'x'; saver.opened('about'); page = 'xy'; saver.edited(); await later(3000);
  expect(store.at(-1)).toEqual(['about', 'xy']);
});

it('says when it could not save straight away', async () => {
  const saver = make(); saver.opened('home');
  broken = new Error('no'); page = 'ab';
  expect(await saver.saveNow()).toBe(false);
  expect(saver.waiting()).toBe(true);
});

it('stops waiting after a while when there is no connection, and still saves later', async () => {
  const saver = make(); saver.opened('home');
  let done; slow = new Promise((resolve) => { done = resolve; });
  page = 'ab'; const asked = saver.saveNow(); await later(8000);
  expect(await asked).toBe(false);
  expect(shown.at(-1)).toBe('failed');
  expect(saver.waiting()).toBe(true);
  done(); await later(0);
  expect(store).toEqual([['home', 'ab']]);
  expect(shown.at(-1)).toBe('saved');
});

it('never saves before a page is open, or while it cannot be read', async () => {
  const saver = make(); page = 'ab'; saver.edited(); await later(9000);
  expect(await saver.saveNow()).toBe(true);
  saver.opened('home'); page = null; saver.edited(); await later(9000);
  expect(store).toEqual([]);
});

it('does not put saving off for ever while someone keeps typing', async () => {
  const saver = make(); saver.opened('home');
  for (let typed = 0; typed < 20; typed += 1) { page += '!'; saver.edited(); await later(1000); }
  expect(store.length).toBeGreaterThan(0);
});

it('stops when the editor closes', async () => {
  const saver = make(); saver.opened('home'); page = 'ab'; saver.edited(); saver.stop(); await later(9000);
  expect(store).toEqual([]);
});
