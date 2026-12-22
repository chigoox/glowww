'use client';
import { useState } from 'react';
import { Button, Skeleton } from 'antd';
import DayChart from '../../Components/ui/DayChart';
import LoadError from '../../Components/ui/LoadError';
import StatStrip from '../../Components/ui/StatStrip';
import useAnswer from '../../Hooks/useAnswer';
import { count, shortDate } from '@/lib/format';
import RangePicker from '../RangePicker';

function List({ title, action, children }) {
  return (
    <section className="min-w-0 rounded-xl border border-line bg-panel">
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
        <h2 className="m-0 text-base font-semibold text-ink">{title}</h2>
        {action}
      </div>
      <ul className="m-0 list-none p-0 pb-2">{children}</ul>
    </section>
  );
}

export default function Overview({ onOpen }) {
  const [range, setRange] = useState('30d');
  const numbers = useAnswer(`/api/admin/platform/metrics?range=${range}`);
  const daily = useAnswer(`/api/admin/platform/timeseries?range=${range}`);
  const { metrics = {}, topSites = [], recentActivity = [] } = numbers.answer || {};

  if (numbers.error) return <LoadError onRetry={numbers.reload}>The platform numbers could not be loaded.</LoadError>;
  return (
    <>
      <RangePicker value={range} onChange={setRange} />
      <StatStrip
        loading={!numbers.answer}
        stats={[
          { label: 'People', value: count(metrics.totalUsers), note: `${count(metrics.newUsers)} new` },
          { label: 'Sites', value: count(metrics.totalSites), note: `${count(metrics.newSites)} new` },
          { label: 'Live sites', value: count(metrics.publishedSites), note: metrics.totalSites > 0 && `${Math.round((metrics.publishedSites / metrics.totalSites) * 100)}% of all sites` },
          { label: 'Visitors', value: count(metrics.totalVisitors), note: metrics.totalVisitors == null ? 'See Services' : `${count(metrics.totalPageViews)} page views` }
        ]}
      />
      {daily.error ? <LoadError onRetry={daily.reload}>The daily numbers could not be loaded.</LoadError>
        : !daily.answer ? <Skeleton active paragraph={{ rows: 5 }} /> : (
          <div className="grid gap-6 lg:grid-cols-2">
            <DayChart title="New people" days={daily.answer.series} field="users" unit={['person', 'people']} height={200} />
            <DayChart title="New sites" days={daily.answer.series} field="sites" unit={['site', 'sites']} height={200} />
          </div>
        )}
      {numbers.answer && (
        <div className={topSites.length ? 'grid items-start gap-6 lg:grid-cols-2' : ''}>
          {topSites.length > 0 && (
            <List title="Busiest sites" action={<Button type="link" size="small" className="px-0!" onClick={() => onOpen('sites')}>All sites</Button>}>
              {topSites.map((site) => (
                <li key={site.id} className="flex justify-between gap-4 px-5 py-2">
                  <span className="min-w-0 truncate text-ink">{site.name}<span className="text-ink-faint"> by {site.username || 'someone'}</span></span>
                  <span className="shrink-0 tabular-nums text-ink-soft">{count(site.totalViews)} views</span>
                </li>
              ))}
            </List>
          )}
          <List title="Latest">
            {recentActivity.length === 0 && <li className="px-5 py-2 text-ink-soft">Nothing yet. New accounts, sites and emails show here.</li>}
            {recentActivity.map((event, index) => (
              <li key={index} className="flex justify-between gap-4 px-5 py-2">
                <span className="min-w-0 truncate text-ink">{event.description}</span>
                <span className="shrink-0 text-ink-faint">{shortDate(event.timestamp)}</span>
              </li>
            ))}
          </List>
        </div>
      )}
    </>
  );
}
