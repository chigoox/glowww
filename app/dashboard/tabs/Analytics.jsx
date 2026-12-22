'use client';
import { useMemo, useState } from 'react';
import { Segmented, Select, Skeleton, Table } from 'antd';
import DayChart, { dayTick } from '../../Components/ui/DayChart';
import StatStrip from '../../Components/ui/StatStrip';
import LoadError from '../../Components/ui/LoadError';
import useAnswer from '../../Hooks/useAnswer';
import { count } from '@/lib/format';
import { visitorReport } from '@/lib/visitorReport';

const RANGES = [['7d', 7, '7 days'], ['30d', 30, '30 days'], ['90d', 90, '90 days'], ['1y', 365, 'Year']];
// `rows` are per site and day: { date, siteId, pageViews, sessions }.
export default function Analytics({ user, sites, siteId, onPickSite }) {
  const [range, setRange] = useState('30d');
  const { answer, error, loading, reload } = useAnswer(`/api/user/analytics?userId=${encodeURIComponent(user.uid)}&range=${range}`);
  const analytics = answer?.analytics;
  const days = RANGES.find(([key]) => key === range)[1];
  const report = useMemo(() => analytics?.success && visitorReport(analytics.dailyData, { range: days, siteId }), [analytics, days, siteId]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          className="min-w-52"
          aria-label="Site"
          value={siteId || ''}
          onChange={(id) => onPickSite(id || null)}
          options={[{ value: '', label: 'All sites' }, ...sites.map((site) => ({ value: site.id, label: site.name }))]}
        />
        <Segmented value={range} onChange={setRange} options={RANGES.map(([value, , label]) => ({ value, label }))} aria-label="Time to show" />
      </div>

      {error ? <LoadError onRetry={reload}>Your visitor numbers could not be loaded.</LoadError>
        : loading ? <Skeleton active paragraph={{ rows: 8 }} />
          : analytics?.error === 'Google Analytics not configured' ? (
            <div className="rounded-xl border border-dashed border-line px-6 py-12 text-center">
              <p className="m-0 text-lg font-semibold text-ink">Visitors aren't being counted yet</p>
              <p className="mx-auto mb-0 mt-1 max-w-md text-ink-soft">Counting isn't switched on for this service, so there is nothing to show for any site. Your sites work normally in the meantime.</p>
            </div>
          ) : !report ? <LoadError onRetry={reload}>Your visitor numbers could not be loaded.</LoadError> : (
            <>
              <StatStrip stats={[
                { label: 'Page views', value: count(report.views) },
                { label: 'Visits', value: count(report.visits) },
                { label: 'Views per visit', value: report.visits ? (report.views / report.visits).toFixed(1) : '0' },
                { label: 'Busiest day', value: report.busiest ? dayTick(report.busiest.date) : 'None yet', note: report.busiest && `${count(report.busiest.views)} views` }
              ]} />
              <DayChart title="Page views" days={report.daily} field="views" unit={['view', 'views']} />
              {!siteId && sites.length > 1 && (
                <Table
                  rowKey="id"
                  pagination={false}
                  dataSource={sites.map((site) => ({ ...site, ...visitorReport(analytics.dailyData, { range: days, siteId: site.id }) }))}
                  scroll={{ x: true }}
                  columns={[
                    { title: 'Site', dataIndex: 'name' },
                    { title: 'Page views', dataIndex: 'views', align: 'right', defaultSortOrder: 'descend', sorter: (a, b) => a.views - b.views },
                    { title: 'Visits', dataIndex: 'visits', align: 'right', sorter: (a, b) => a.visits - b.visits }
                  ]}
                />
              )}
            </>
          )}
    </div>
  );
}
