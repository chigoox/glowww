// The Booking block: what a business offers on Boox, on its own website.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PageView, { canDraw } from '@/app/Components/live/PageView';
import { pageForVisitors } from '@/lib/pageForVisitors';
import { createFakeBoox, FADE_HOUSE } from '../support/fakeBoox';

const node = (name, props = {}, more = {}) => ({ type: { resolvedName: name }, isCanvas: false, props, displayName: name, custom: {}, parent: 'ROOT', nodes: [], linkedNodes: {}, hidden: false, ...more });
const pageWith = (...bookings) => ({
  ROOT: node('Root', {}, { isCanvas: true, parent: null, nodes: bookings.map((_, at) => `b${at}`) }),
  ...Object.fromEntries(bookings.map((props, at) => [`b${at}`, node('Booking', props)]))
});
const site = { pages: [], siteName: 'Fade House', base: '', at: '/' };
const seen = async (page) => {
  const nodes = await pageForVisitors(page);
  expect(canDraw(nodes)).toBe(true);
  return renderToStaticMarkup(<PageView nodes={nodes} site={site} />);
};
const words = (html) => html.replace(/<[^>]*>/g, '|').replace(/&amp;/g, '&').split('|').map((word) => word.trim()).filter(Boolean);

let boox;
let now = Date.now();
const later = (minutes) => { now += minutes * 60 * 1000; };
beforeEach(() => {
  later(24 * 60); // so nothing is remembered from the last test
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  boox = createFakeBoox(structuredClone(FADE_HOUSE));
  jest.spyOn(global, 'fetch').mockImplementation(boox.fetch);
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('shows every service with its price, and a way to book', async () => {
  const html = await seen(pageWith({ business: 'fadehouse' }));
  expect(words(html)).toEqual([
    'Cuts', 'Kids cut', '$25', '1 hr 30 min', 'Skin fade', '$45.50', '45 min',
    'Beards', 'Hot towel shave', '$30', '30 min', 'Razor & hot towel',
    'Add-ons', 'Eyebrows', '$10', '10 min', 'Book now'
  ]);
  expect(html).toContain('href="https://boox.ed5enterprise.com/fadehouse/Booking"');
});

test('a price changed in Boox is changed on the site, without publishing again', async () => {
  const saved = pageWith({ business: 'fadehouse' });
  await seen(saved);
  const raised = structuredClone(FADE_HOUSE);
  raised.Services.SRV_2.metadata.price = '50';
  fetch.mockImplementation(createFakeBoox(raised).fetch);
  later(2);
  expect(words(await seen(saved))).toContain('$50');
});

test('leaves out what its owner turned off', async () => {
  expect(words(await seen(pageWith({ business: 'fadehouse', showServices: false, buttonText: 'Get a chair' })))).toEqual(['Get a chair']);
  expect(words(await seen(pageWith({ business: 'fadehouse', showAbout: false, showAddOns: false })))).not.toEqual(expect.arrayContaining(['Razor & hot towel']));
});

test('while Boox can’t be reached, visitors can still go and book', async () => {
  boox.down = true;
  const html = await seen(pageWith({ business: 'fadehouse' }));
  expect(words(html)).toEqual(['Book now']);
  expect(html).toContain('href="https://boox.ed5enterprise.com/fadehouse/Booking"');
});

test('visitors never see one that isn’t connected to a business', async () => {
  expect(words(await seen(pageWith({ business: '' }, { business: 'nobody' }, {})))).toEqual([]);
});

test('prices saved inside the page itself count for nothing', async () => {
  const html = await seen(pageWith({ business: 'nobody', shown: { name: 'x', booking: 'https://evil.test', services: [{ name: 'Fake', price: '$1' }], addOns: [] } }));
  expect(html).not.toMatch(/Fake|evil/);
});

test('asks Boox once for a business shown twice', async () => {
  await seen(pageWith({ business: 'fadehouse' }, { business: 'fadehouse', showServices: false }));
  expect(boox.asked.map(({ collection }) => collection)).toEqual(['Owners', 'Services']);
});

test('a page without one doesn’t ask Boox anything', async () => {
  await pageForVisitors({ ROOT: node('Root', {}, { isCanvas: true, parent: null, nodes: ['t'] }), t: node('Text', { text: 'Hi' }) });
  expect(boox.asked).toEqual([]);
});
