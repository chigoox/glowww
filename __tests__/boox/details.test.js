// What somebody's Boox page already says about their business, for filling in their website.
import { readDetails } from '@/lib/boox';
import { createFakeBoox } from '../support/fakeBoox';

const about = async (siteInfo) => {
  jest.spyOn(global, 'fetch').mockImplementation(createFakeBoox({ Owners: { one: { userName: 'shop', email: 'private@example.com', siteInfo } } }).fetch);
  return readDetails('shop');
};
let now = Date.now();
beforeEach(() => {
  now += 24 * 60 * 60 * 1000; // so nothing is remembered from the last test
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});
afterEach(() => jest.restoreAllMocks());

const open = (from, to) => ({ open: from, close: to, closed: false });
const PHOTOS = 'https://firebasestorage.googleapis.com/v0/b/queen-294db.firebasestorage.app/o/categories%2F';

test('brings the name, words and ways to reach the business', async () => {
  expect(await about({
    name: 'Fade House', heading: 'Sharp cuts', subHeading: 'Walk-ins welcome', description: '<div><p>Open since 2012.</p><p>Three chairs &amp; one dog.</p></div>',
    business: { phone: '555 0100', address: '12 High St', instagram: '@fadehouse', tiktok: 'https://www.tiktok.com/@fade' }
  })).toMatchObject({
    name: 'Fade House', intro: 'Sharp cuts. Walk-ins welcome', about: 'Open since 2012.\nThree chairs & one dog.', phone: '555 0100', address: '12 High St',
    links: [{ label: 'Instagram', to: '@fadehouse' }, { label: 'TikTok', to: 'https://www.tiktok.com/@fade' }]
  });
});

test('a line that already ends in a full stop doesn’t get a second one', async () => {
  expect((await about({ heading: 'Need a trim?', subHeading: 'Book today.' })).intro).toBe('Need a trim? Book today.');
});

test('days with the same hours share a line, in the order of the week', async () => {
  const { hours } = await about({ business: { hours: { sat: open('10:00', '16:30'), mon: { closed: true, open: '09:00', close: '18:00' }, tue: open('09:00', '18:00'), wed: open('09:00', '18:00'), thu: open('09:00', '18:00'), fri: open('12:00', '20:15'), sun: { closed: true } } } });
  expect(hours).toEqual([
    { days: 'Mon', times: 'Closed' }, { days: 'Tue to Thu', times: '9am to 6pm' }, { days: 'Fri', times: '12pm to 8:15pm' }, { days: 'Sat', times: '10am to 4:30pm' }, { days: 'Sun', times: 'Closed' }
  ]);
});

test('two days in a row are named, and a day left empty splits a line', async () => {
  const { hours } = await about({ business: { hours: { mon: open('09:00', '17:00'), tue: open('09:00', '17:00'), wed: { open: '09:00' }, thu: open('09:00', '17:00') } } });
  expect(hours).toEqual([{ days: 'Mon and Tue', times: '9am to 5pm' }, { days: 'Thu', times: '9am to 5pm' }]);
});

test('hours nobody filled in aren’t shown as closed all week', async () => {
  const shut = Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((day) => [day, { closed: true }]));
  expect((await about({ business: { hours: shut } })).hours).toEqual([]);
  expect((await about({ business: { hours: { mon: 'by appointment', tue: open('25:00', 'late') } } })).hours).toEqual([]);
});

test('finds the photos of their work, then of their services, each once', async () => {
  const { photos } = await about({
    portfolio: [{ name: 'Fades', images: [`${PHOTOS}1.jpg?alt=media`, `${PHOTOS}2.jpg?alt=media`] }, { name: 'Beards', images: [`${PHOTOS}1.jpg?alt=media`] }],
    categories: [{ name: 'Cuts', image: `${PHOTOS}3.jpg?alt=media` }, { name: 'Empty', image: null }]
  });
  expect(photos).toEqual([1, 2, 3].map((n) => `${PHOTOS}${n}.jpg?alt=media`));
});

test('only takes photos from where Boox keeps them, and no more than fit on a page', async () => {
  const elsewhere = ['http://169.254.169.254/latest', 'https://example.com/a.jpg', 'https://firebasestorage.googleapis.com.example.com/a.jpg', 'https://firebasestorage.googleapis.com@example.com/a.jpg', 7];
  const { photos } = await about({ portfolio: [{ images: [...elsewhere, ...Array.from({ length: 20 }, (_, n) => `${PHOTOS}${n}.jpg`)] }, { images: 'none' }, null] });
  expect(photos).toHaveLength(12);
  expect(photos.every((one) => one.startsWith(PHOTOS))).toBe(true);
});

test('a business that filled in nothing gives nothing to fill in', async () => {
  const nothing = { name: '', intro: '', about: '', phone: '', address: '', hours: [], links: [], photos: [] };
  expect(await about({ name: '', heading: '', description: '<div></div>', categories: [{ name: '', image: null }] })).toEqual(nothing);
  now += 24 * 60 * 60 * 1000;
  expect(await about(undefined)).toEqual(nothing);
});

test('knows nobody by a name that isn’t there', async () => {
  jest.spyOn(global, 'fetch').mockImplementation(createFakeBoox({ Owners: {} }).fetch);
  expect(await readDetails('nobody')).toBeNull();
});
