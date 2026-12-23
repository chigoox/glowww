const { keepFirstPage, firstPage, recalled, remember } = require('@/lib/pageDetails');
const { exampleFor } = require('@/lib/examplePages');
const { TRADES } = require('@/lib/pageLooks');

const shelf = (kept = {}) => ({ getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = String(value); }, removeItem: (key) => { delete kept[key]; } });
const CHOSEN = { name: 'Iron Yard', trade: 'trainer', look: 'poster', color: '#0a3d2c' };
const NOON = new Date('2027-01-05T12:00:00Z');

beforeEach(() => jest.useFakeTimers({ now: NOON }));
afterEach(() => jest.useRealTimers());

describe('a page started on the home page', () => {
  test('fills in the first site its maker opens', () => {
    const store = shelf();
    keepFirstPage(CHOSEN, store);
    expect(firstPage(store)).toEqual(CHOSEN);
    expect(recalled('s1', 'Iron Yard Gym', store)).toMatchObject({ name: 'Iron Yard Gym', trade: 'trainer', look: 'poster', color: '#0a3d2c', services: [] });
  });

  test('is only used once', () => {
    const store = shelf();
    keepFirstPage(CHOSEN, store);
    remember('s1', recalled('s1', 'Iron Yard', store), store);
    expect(firstPage(store)).toBeNull();
    expect(recalled('s2', 'Second', store)).toMatchObject({ name: 'Second', trade: '', look: '' });
  });

  test('never replaces details somebody already typed for a site', () => {
    const store = shelf();
    remember('s1', { name: 'Fade Room', trade: 'barber' }, store);
    keepFirstPage(CHOSEN, store);
    expect(recalled('s1', 'x', store)).toMatchObject({ name: 'Fade Room', trade: 'barber' });
  });

  test('is forgotten after a day', () => {
    const store = shelf();
    keepFirstPage(CHOSEN, store);
    jest.setSystemTime(NOON.getTime() + 25 * 60 * 60 * 1000);
    expect(firstPage(store)).toBeNull();
  });

  test('is ignored when the browser keeps nothing or something unreadable', () => {
    expect(firstPage(shelf())).toBeNull();
    expect(firstPage(shelf({ 'site-studio-first-page': '{oops' }))).toBeNull();
    expect(firstPage(shelf({ 'site-studio-first-page': '"text"' }))).toBeNull();
    expect(() => keepFirstPage(CHOSEN, { setItem() { throw new Error('full'); } })).not.toThrow();
  });
});

test('every trade has an example page with prices', () => {
  for (const { id } of TRADES) {
    const { trade, name, services, address, hours } = exampleFor(id);
    expect(trade).toBe(id);
    expect(name && address && hours.length).toBeTruthy();
    expect(services.length).toBeGreaterThan(2);
    for (const service of services) expect(service).toEqual({ name: expect.any(String), price: expect.stringMatching(/^\$\d+$/), minutes: expect.any(String), note: '' });
  }
});
