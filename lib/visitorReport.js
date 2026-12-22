// Turns Google Analytics' per-day, per-site rows into what the Analytics tab shows.
// Visitors are left out on purpose: adding up each day's visitors counts anyone who
// comes back twice, so views and visits are the honest totals.
const isoDay = (date) => date.toISOString().slice(0, 10);

export function visitorReport(rows, { range, siteId, today = new Date() }) {
  const daily = Array.from({ length: range }, (_, index) => ({
    date: isoDay(new Date(today.getTime() - (range - 1 - index) * 24 * 60 * 60 * 1000)),
    views: 0
  }));
  const byDate = new Map(daily.map((day) => [day.date.replaceAll('-', ''), day]));
  let views = 0;
  let visits = 0;
  for (const row of rows) {
    const day = byDate.get(row.date);
    if (!day || (siteId && row.siteId !== siteId)) continue;
    day.views += row.pageViews;
    views += row.pageViews;
    visits += row.sessions;
  }
  const busiest = daily.reduce((best, day) => (day.views > (best?.views || 0) ? day : best), null);
  return { daily, views, visits, busiest };
}
