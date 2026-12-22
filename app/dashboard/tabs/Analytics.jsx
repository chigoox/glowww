'use client';
import { useMemo, useState } from 'react';
import { Segmented, Select, Skeleton, Table } from 'antd';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import StatStrip from '../../Components/ui/StatStrip';
import LoadError from '../../Components/ui/LoadError';
import useAnswer from '../../Hooks/useAnswer';
import { count, shortDate } from '@/lib/format';
import { visitorReport } from '@/lib/visitorReport';

const RANGES = [['7d', 7, '7 days'], ['30d', 30, '30 days'], ['90d', 90, '90 days'], ['1y', 365, 'Year']];
// Days arrive as '2026-03-01'. Read at noon so no time zone moves them a day back.
const dayName = (date) => shortDate(`${date}T12:00:00`);
const dayTick = (date) => dayName(date).replace(/, \d+$/, '');

function DayTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { date, views } = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-panel px-3 py-2 shadow-lg">
      <div className="font-semibold tabular-nums text-ink">{views.toLocaleString('en-US')} {views === 1 ? 'view' : 'views'}</div>
      <div className="text-sm text-ink-soft">{dayName(date)}</div>
    </div>
  );
}

function ViewsByDay({ daily }) {
  return (
    <figure className="m-0 rounded-xl border border-line bg-panel p-5">
      <figcaption className="mb-4 font-semibold text-ink">Page views each day</figcaption>
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={daily} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border-color)" />
          <XAxis dataKey="date" tickFormatter={dayTick} tickLine={false} axisLine={false} minTickGap={40} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
          <YAxis allowDecimals={false} tickFormatter={count} tickLine={false} axisLine={false} width={40} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
          <Tooltip content={<DayTip />} cursor={{ stroke: 'var(--text-muted)' }} />
          <Area dataKey="views" type="linear" stroke="var(--accent-color)" strokeWidth={2} fill="var(--accent-color)" fillOpacity={0.12} isAnimationActive={false} activeDot={{ r: 5, stroke: 'var(--panel-bg)', strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
      <details className="mt-3 text-ink-soft">
        <summary className="cursor-pointer">Show as a table</summary>
        <Table
          size="small"
          className="mt-3"
          rowKey="date"
          dataSource={daily.toReversed()}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          columns={[{ title: 'Day', dataIndex: 'date', render: dayName }, { title: 'Page views', dataIndex: 'views', align: 'right', sorter: (a, b) => a.views - b.views }]}
        />
      </details>
    </figure>
  );
}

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
              <ViewsByDay daily={report.daily} />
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
