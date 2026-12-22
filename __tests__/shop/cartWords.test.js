import { whatChanged } from '@/lib/cartWords';

const adjusted = (...reasons) => ({ adjustments: reasons.map((reason) => ({ reason })) });

test('says what the check took out of the cart, in plain words', () => {
  expect(whatChanged({ ...adjusted('not_for_sale'), removedItemIds: ['a'] })).toBe('1 item is no longer for sale, so we took it out.');
  expect(whatChanged({ ...adjusted('out_of_stock', 'out_of_stock'), removedItemIds: ['a', 'b'] })).toBe('2 items sold out, so we took them out.');
  expect(whatChanged({ ...adjusted('variant_not_found'), removedItemIds: ['a'] })).toBe('1 item needs its option chosen again, so we took it out.');
});

test('says when fewer are left than were asked for', () => {
  expect(whatChanged(adjusted('stock_clamped'))).toBe('There are fewer left of 1 item than you asked for, so we lowered the amount.');
});

test('says each thing that happened', () => {
  expect(whatChanged({ ...adjusted('out_of_stock', 'stock_clamped'), removedItemIds: ['a'] }))
    .toBe('1 item sold out, so we took it out. There are fewer left of 1 item than you asked for, so we lowered the amount.');
});

test('counts an item that vanished without a reason', () => {
  expect(whatChanged({ adjustments: [], removedItemIds: ['gone'] })).toBe('1 item is no longer for sale, so we took it out.');
});

test('falls back to the prices when nothing left the cart', () => {
  expect(whatChanged({ adjustments: [], removedItemIds: [] })).toBe('A price or code changed. Check the total before you pay.');
});
