import { visitorReport } from '@/lib/visitorReport';

const today = new Date('2026-03-03T10:00:00Z');
const days = [
  { date: '20260301', siteId: 'a', pageViews: 10, sessions: 4 },
  { date: '20260301', siteId: 'b', pageViews: 5, sessions: 5 },
  { date: '20260303', siteId: 'a', pageViews: 2, sessions: 2 }
];

test('adds every site together, day by day, and shows quiet days as zero', () => {
  expect(visitorReport(days, { range: 3, today }).daily).toEqual([
    { date: '2026-03-01', views: 15 },
    { date: '2026-03-02', views: 0 },
    { date: '2026-03-03', views: 2 }
  ]);
});

test('totals the views and visits', () => {
  expect(visitorReport(days, { range: 3, today })).toMatchObject({ views: 17, visits: 11 });
});

test('can look at one site only', () => {
  expect(visitorReport(days, { range: 3, today, siteId: 'b' })).toMatchObject({ views: 5, visits: 5 });
});

test('names the busiest day', () => {
  expect(visitorReport(days, { range: 3, today }).busiest).toEqual({ date: '2026-03-01', views: 15 });
});

test('has no busiest day when nobody came', () => {
  expect(visitorReport([], { range: 3, today }).busiest).toBeNull();
});

test('leaves out days before the range', () => {
  expect(visitorReport(days, { range: 1, today }).views).toBe(2);
});
