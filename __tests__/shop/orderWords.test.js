const { countryName, deliveryLines } = require('@/lib/orderWords');

it('writes an address the way it goes on a parcel', () => {
  expect(deliveryLines({ name: 'Bea Ruiz', address: { line1: '1 Main St', line2: 'Apt 2', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' } }))
    .toEqual(['Bea Ruiz', '1 Main St', 'Apt 2', 'Austin, TX 78701', 'United States']);
});

it('leaves out what the shopper did not give', () => {
  expect(deliveryLines({ name: 'Bea', address: { line1: '1 Rue A', line2: null, city: 'Paris', state: '', postal_code: null, country: 'FR' } })).toEqual(['Bea', '1 Rue A', 'Paris', 'France']);
  expect(deliveryLines({ name: 'Bea', address: null })).toEqual(['Bea']);
  expect(deliveryLines(null)).toEqual([]);
});

it('names a country it has never heard of by its code', () => {
  expect(countryName('US')).toBe('United States');
  expect(countryName('ZZZZ')).toBe('ZZZZ');
});
