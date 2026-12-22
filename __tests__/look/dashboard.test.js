import { arrivalNotice, openingTab, orderStatus, planFor } from '@/lib/dashboard';

describe('which tab opens', () => {
  test('the one named in the address', () => {
    expect(openingTab('?tab=emails')).toBe('emails');
  });
  test('Overview when the name is missing or unknown', () => {
    expect(openingTab('')).toBe('overview');
    expect(openingTab('?tab=__proto__')).toBe('overview');
  });
  test('Payments after connecting Stripe or PayPal, even when the address names no tab', () => {
    expect(openingTab('?connect=stripe_error&reason=expired')).toBe('payments');
  });
});

describe('what a person is told when they come back from Stripe or PayPal', () => {
  test('nothing on an ordinary visit', () => {
    expect(arrivalNotice('?tab=sites')).toBeNull();
  });
  test('that connecting worked', () => {
    expect(arrivalNotice('?connect=paypal_success')).toEqual({ type: 'success', text: 'PayPal is connected' });
  });
  test('that they changed their mind', () => {
    expect(arrivalNotice('?connect=stripe_error&reason=access_denied')).toEqual({ type: 'info', text: 'Stripe was not connected because the request was cancelled.' });
  });
  test('what to do when it took too long', () => {
    expect(arrivalNotice('?connect=stripe_error&reason=expired')).toEqual({ type: 'error', text: 'That took too long, so Stripe was not connected. Try again.' });
  });
  test('what to do about any other fault, without repeating words from the address', () => {
    expect(arrivalNotice('?connect=stripe_error&reason=call-555-0100')).toEqual({ type: 'error', text: 'Stripe could not be connected. Try again.' });
  });
  test('that a plan was paid for', () => {
    expect(arrivalNotice('?plan=success')).toEqual({ type: 'success', text: 'Thanks, your payment went through. Your new plan shows here within a minute.' });
  });
});

describe('the plan a person is on', () => {
  test('Free allows one site', () => {
    expect(planFor({})).toEqual({ id: 'free', name: 'Free', maxSites: 1 });
  });
  test('paid plans go by the name they were sold under', () => {
    expect(planFor({ subscriptionTier: 'business' })).toEqual({ id: 'business', name: 'Business', maxSites: -1 });
  });
  test('platform staff have no limit', () => {
    expect(planFor({ tier: 'admin' })).toEqual({ id: 'admin', name: 'Admin', maxSites: -1 });
  });
  test('Free while the account has not loaded', () => {
    expect(planFor(null).id).toBe('free');
  });
});

describe('order states', () => {
  test.each([
    ['pending_payment', 'Waiting for payment'],
    ['expired', 'Not paid'],
    ['paid', 'Paid'],
    ['fulfilled', 'Shipped']
  ])('%s reads as %s', (status, words) => expect(orderStatus(status)).toBe(words));
  test('an unknown state is still readable', () => {
    expect(orderStatus('on_hold')).toBe('On hold');
  });
});
