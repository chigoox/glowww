'use client';
import { useId } from 'react';
import { Table } from 'antd';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { count, shortDate } from '@/lib/format';

// Days arrive as '2026-03-01'. Read at noon so no time zone moves them a day back.
const dayName = (date) => shortDate(`${date}T12:00:00`);
export const dayTick = (date) => dayName(date).replace(/, \d+$/, '');
const tick = { fill: 'var(--text-muted)', fontSize: 12 };

function DayTip({ active, payload, field, unit: [one, many] }) {
  if (!active || !payload?.length) return null;
  const { date, [field]: value } = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-panel px-3 py-2 shadow-lg">
      <div className="font-semibold tabular-nums text-ink">{value.toLocaleString('en-US')} {value === 1 ? one : many}</div>
      <div className="text-sm text-ink-soft">{dayName(date)}</div>
    </div>
  );
}

// One number a day. `days` is [{ date, [field] }], `unit` is ['view', 'views'].
export default function DayChart({ title, days, field, unit, height = 260 }) {
  const id = useId();
  return (
    <figure className="m-0 min-w-0 rounded-xl border border-line bg-panel p-5" aria-labelledby={id}>
      <figcaption id={id} className="mb-4 font-semibold text-ink">{title}</figcaption>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={days} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border-color)" />
          <XAxis dataKey="date" tickFormatter={dayTick} tickLine={false} axisLine={false} minTickGap={40} tick={tick} />
          <YAxis allowDecimals={false} tickFormatter={count} tickLine={false} axisLine={false} width={40} tick={tick} />
          <Tooltip content={<DayTip field={field} unit={unit} />} cursor={{ stroke: 'var(--text-muted)' }} />
          <Area dataKey={field} type="linear" stroke="var(--accent-color)" strokeWidth={2} fill="var(--accent-color)" fillOpacity={0.12} isAnimationActive={false} activeDot={{ r: 5, stroke: 'var(--panel-bg)', strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
      <details className="mt-3 text-ink-soft">
        <summary className="cursor-pointer">Show as a table</summary>
        <Table
          size="small"
          className="mt-3"
          rowKey="date"
          dataSource={days.toReversed()}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          columns={[{ title: 'Day', dataIndex: 'date', render: dayName }, { title, dataIndex: field, align: 'right', sorter: (a, b) => a[field] - b[field] }]}
        />
      </details>
    </figure>
  );
}
