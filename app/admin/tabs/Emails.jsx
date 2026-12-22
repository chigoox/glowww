'use client';
import { useState } from 'react';
import { Skeleton } from 'antd';
import DayChart from '../../Components/ui/DayChart';
import LoadError from '../../Components/ui/LoadError';
import StatStrip from '../../Components/ui/StatStrip';
import useAnswer from '../../Hooks/useAnswer';
import { count } from '@/lib/format';
import Download from '../Download';
import RangePicker from '../RangePicker';

export default function Emails() {
  const [range, setRange] = useState('30d');
  const totals = useAnswer(`/api/admin/platform/email-metrics?range=${range}`);
  const daily = useAnswer(`/api/admin/platform/timeseries?range=${range}`);
  const failed = [totals, daily].find(({ error }) => error);
  if (failed) return <LoadError onRetry={failed.reload}>The email numbers could not be loaded.</LoadError>;

  const { metrics = {}, reports } = totals.answer || {};
  const rate = (value) => (!reports ? 'Not set up' : value == null ? 'None yet' : `${value}%`);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <RangePicker value={range} onChange={setRange} />
        <Download type="emails" />
      </div>
      <StatStrip
        loading={!totals.answer}
        stats={[
          { label: 'Sent', value: count(metrics.totalSent) },
          { label: 'Arrived', value: rate(metrics.deliveryRate), note: reports ? metrics.bounceRate > 0 && `${metrics.bounceRate}% bounced` : 'See Services' },
          { label: 'Opened', value: rate(metrics.openRate), note: reports && 'of those that arrived' },
          { label: 'Clicked', value: rate(metrics.clickRate), note: reports && 'of those that arrived' }
        ]}
      />
      {daily.answer
        ? <DayChart title="Emails sent" days={daily.answer.series} field="emailsSent" unit={['email', 'emails']} />
        : <Skeleton active paragraph={{ rows: 6 }} />}
    </>
  );
}
