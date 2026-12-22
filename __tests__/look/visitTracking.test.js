// What a published site tells Google Analytics, and what it lets an owner put on the page.
import { jsonForScript } from '@/lib/seo';

const ctx = { siteId: 's1', siteName: "Ann's Fade Room", username: 'ann', userUid: 'u1' };
const site = { site_id: 's1', user_id: 'u1', site_name: "Ann's Fade Room" };

const load = () => {
  let tracker;
  jest.isolateModules(() => { tracker = require('@/app/Components/utils/analytics'); });
  return tracker;
};

afterEach(() => { delete global.window; delete process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID; });

test('a page view says which site it was on, so its owner can be shown it', async () => {
  process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = 'G-TEST';
  const sent = [];
  global.window = { gtag: (...call) => sent.push(call), document: { title: 'Home', referrer: '' }, location: { href: 'https://example.com/' } };
  await load().pageView({}, ctx);
  expect(sent).toContainEqual(['event', 'page_view', expect.objectContaining({ page_title: 'Home', ...site })]);
});

test('an item view says which site it was on too', async () => {
  process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID = 'G-TEST';
  const sent = [];
  global.window = { gtag: (...call) => sent.push(call) };
  await load().viewItem({ item_id: 'p1' }, ctx);
  expect(sent).toContainEqual(['event', 'view_item', expect.objectContaining(site)]);
});

test('structured data cannot close its script tag and start another', () => {
  const nasty = '{"name":"</script><script>alert(1)</script>"}';
  expect(jsonForScript(nasty)).not.toContain('<');
  expect(JSON.parse(jsonForScript(nasty))).toEqual(JSON.parse(nasty));
});
