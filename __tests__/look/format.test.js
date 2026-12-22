import { count, money, moneyList, shortDate } from '@/lib/format';

describe('money', () => {
  test('turns the smallest unit into the amount people pay', () => {
    expect(money(3550, 'USD')).toBe('$35.50');
  });
  test('leaves currencies without cents alone', () => {
    expect(money(1200, 'JPY')).toBe('¥1,200');
  });
  test('reads lower-case currency codes, as Stripe sends them', () => {
    expect(money(500, 'gbp')).toBe('£5.00');
  });
  test('still shows an amount when the currency is not a real one', () => {
    expect(money(500, 'nonsense')).toBe('5.00');
  });
});

describe('moneyList', () => {
  test('keeps currencies apart instead of adding them together', () => {
    expect(moneyList({ USD: 1000, EUR: 250 })).toBe('$10.00 + €2.50');
  });
  test('is zero dollars when nothing has sold', () => {
    expect(moneyList({})).toBe('$0.00');
  });
});

describe('count', () => {
  test('shortens big numbers', () => {
    expect([0, 999, 12345].map(count)).toEqual(['0', '999', '12.3K']);
  });
  test('says when there is nothing to count with, rather than zero', () => {
    expect(count(null)).toBe('Not set up');
  });
});

describe('shortDate', () => {
  test('reads times however they were saved', () => {
    const day = new Date(2026, 4, 9, 12);
    const stored = { toDate: () => day };
    expect([day, day.getTime(), day.toISOString(), stored].map((value) => shortDate(value))).toEqual(Array(4).fill('May 9, 2026'));
  });
  test('is empty when there is no date', () => {
    expect([undefined, null, 'soon'].map((value) => shortDate(value))).toEqual(['', '', '']);
  });
});
