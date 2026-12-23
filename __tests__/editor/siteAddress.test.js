import { draftPath, followName, sitePath } from '@/lib/siteAddress';

describe('a site\'s public path', () => {
  it('uses the address, or the name made safe for a link when there is none', () => {
    expect(sitePath('ann', { name: 'Fade Room', subdomain: 'fade-room' })).toBe('/u/ann/fade-room');
    expect(sitePath('ann', { name: 'Cuts & Co / 2' })).toBe('/u/ann/Cuts%20%26%20Co%20%2F%202');
    expect(sitePath('ann', { name: 'Fade Room', subdomain: 'fade-room' }, 'about us')).toBe('/u/ann/fade-room/about%20us');
  });
});

it('keeps a draft at an address of its own', () => {
  expect(draftPath('ann', { name: 'Fade Room', subdomain: 'fade-room' }, 'about us')).toBe('/draft/ann/fade-room/about%20us');
});

describe('the address suggested while someone types a site name', () => {
  const type = (text, start = '') => [...text].reduce(
    ({ name, address }, letter) => ({ name: name + letter, address: followName(address, name, name + letter) }),
    { name: '', address: start }
  ).address;

  it('follows the whole name, not its first letter', () => {
    expect(type('Fade Room!')).toBe('fade-room');
  });

  it('stops following once they have chosen their own', () => {
    expect(followName('my-shop', 'Fade', 'Fade R')).toBe('my-shop');
  });
});
