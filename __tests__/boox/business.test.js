import { readBusiness } from '@/lib/boox';
import { booxNameIn, opensHere } from '@/lib/booxAddress';
import { createFakeBoox, FADE_HOUSE } from '../support/fakeBoox';

let boox;
let now = Date.now();
const later = (minutes) => { now += minutes * 60 * 1000; };
beforeEach(() => {
  later(24 * 60); // so nothing is remembered from the last test
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  boox = createFakeBoox(FADE_HOUSE);
  jest.spyOn(global, 'fetch').mockImplementation(boox.fetch);
});
afterEach(() => jest.restoreAllMocks());

describe('reading a business from Boox', () => {
  test('brings its services with today’s prices, in the business’s own order of kinds', async () => {
    const { services } = await readBusiness('fadehouse');
    expect(services).toEqual([
      { name: 'Kids cut', about: '', price: '$25', time: '1 hr 30 min', kind: 'Cuts' },
      { name: 'Skin fade', about: '', price: '$45.50', time: '45 min', kind: 'Cuts' },
      { name: 'Hot towel shave', about: 'Razor & hot towel', price: '$30', time: '30 min', kind: 'Beards' }
    ]);
  });

  test('keeps add-ons apart from what can be booked on its own', async () => {
    expect((await readBusiness('fadehouse')).addOns).toEqual([{ name: 'Eyebrows', about: '', price: '$10', time: '10 min', kind: '' }]);
  });

  test('brings the name, contact details and where to book', async () => {
    expect(await readBusiness('fadehouse')).toMatchObject({
      name: 'Fade House', phone: '555 0100', address: '12 High St', instagram: '@fadehouse', behind: '#101010',
      booking: 'https://boox.ed5enterprise.com/fadehouse/Booking'
    });
  });

  test('never asks for private details, such as the owner’s email', async () => {
    expect(JSON.stringify(await readBusiness('fadehouse'))).not.toContain('private@example.com');
    for (const [, { body }] of fetch.mock.calls) {
      const { from, select } = JSON.parse(body).structuredQuery;
      if (from[0].collectionId === 'Owners') expect(select.fields.map(({ fieldPath }) => fieldPath)).toEqual(['siteInfo']);
    }
  });

  test('knows nobody by a name that isn’t there', async () => {
    expect(await readBusiness('nobody')).toBe(null);
  });

  test('says so when Boox can’t be reached', async () => {
    boox.down = true;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(readBusiness('fadehouse')).rejects.toMatchObject({ code: 'BOOX_AWAY', refusal: true });
  });

  test('copes with a business that has filled in nothing', async () => {
    jest.restoreAllMocks();
    jest.spyOn(global, 'fetch').mockImplementation(createFakeBoox({ Owners: { new1: { userName: 'new' } } }).fetch);
    expect(await readBusiness('new')).toMatchObject({ name: 'new', services: [], addOns: [], phone: '' });
  });

  test('leaves out a price or time that was never filled in', async () => {
    jest.restoreAllMocks();
    const Services = { a: { owner: 'x', name: 'Chat', metadata: { price: '', time: '' } }, b: { owner: 'x', name: 'Look', metadata: { price: 'ask', time: '0' } }, c: { owner: 'x', name: 'Gift', metadata: { price: '0', time: '60' } }, d: { owner: 'x', metadata: {} } };
    jest.spyOn(global, 'fetch').mockImplementation(createFakeBoox({ Owners: { x: { userName: 'x' } }, Services }).fetch);
    expect((await readBusiness('x')).services.map(({ name, price, time }) => [name, price, time])).toEqual([['Chat', '', ''], ['Look', '', ''], ['Gift', 'Free', '1 hr']]);
  });
});

describe('which business somebody means', () => {
  test.each([
    ['fadehouse', 'fadehouse'], ['  @fadehouse ', 'fadehouse'], ['https://booxlit.com/fadehouse/Booking', 'fadehouse'], ['booxlit.com/fadehouse', 'fadehouse'],
    ['https://boox.ed5enterprise.com/Fade%20House/Booking?embed=1', 'Fade House'], ['www.booxlit.com/fadehouse/', 'fadehouse'],
    ['https://instagram.com/fadehouse', ''], ['https://booxlit.com/', ''], ['', ''], [undefined, ''], ['https://booxlit.com/%E0%A4%A', '']
  ])('%s', (typed, name) => expect(booxNameIn(typed)).toBe(name));
});

describe('where a booking can open inside the page', () => {
  test.each([
    ['https://studio.ed5enterprise.com', true], ['https://sign.studio.ed5enterprise.com', true], ['http://localhost:3000', true],
    ['https://ed5enterprise.com', false], ['http://studio.ed5enterprise.com', false], ['https://fadehouse.com', false], ['https://ed5enterprise.com.evil.com', false], ['https://evil-ed5enterprise.com', false]
  ])('%s: %s', (origin, opens) => expect(opensHere(origin, true)).toBe(opens));

  // Boox still sends its own window to Stripe to pay, and Stripe won't open inside another page.
  test('not until Boox can take the payment from there', () => expect(opensHere('https://fade.ed5enterprise.com')).toBe(false));
});

describe('how often Boox is asked', () => {
  const priceNow = async () => (await readBusiness('fadehouse')).services[1].price;
  const charge = (price) => {
    const changed = structuredClone(FADE_HOUSE);
    changed.Services.SRV_2.metadata.price = price;
    fetch.mockImplementation(createFakeBoox(changed).fetch);
  };

  test('a busy page asks once a minute', async () => {
    await Promise.all([priceNow(), priceNow()]);
    later(0.9);
    await priceNow();
    expect(boox.asked.map(({ collection }) => collection)).toEqual(['Owners', 'Services']);
  });

  test('the first visitor in days still sees today’s price', async () => {
    expect(await priceNow()).toBe('$45.50');
    charge('50');
    later(3 * 24 * 60);
    expect(await priceNow()).toBe('$50');
  });

  test('a short break at Boox doesn’t empty the page, a long one isn’t covered with old prices', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await priceNow();
    boox.down = true;
    later(50);
    expect(await priceNow()).toBe('$45.50');
    later(20);
    await expect(priceNow()).rejects.toMatchObject({ code: 'BOOX_AWAY' });
    boox.down = false;
    later(1);
    expect(await priceNow()).toBe('$45.50');
  });

  test('while it’s away, visitors don’t each wait to find that out', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    boox.down = true;
    await expect(priceNow()).rejects.toMatchObject({ code: 'BOOX_AWAY' });
    await expect(priceNow()).rejects.toMatchObject({ code: 'BOOX_AWAY' });
    expect(boox.asked).toHaveLength(1);
  });
});
