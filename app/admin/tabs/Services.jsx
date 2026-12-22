'use client';
import { Button, Skeleton } from 'antd';
import { CheckCircleFilled, CloseCircleFilled, MinusCircleOutlined } from '@ant-design/icons';
import LoadError from '../../Components/ui/LoadError';
import useAnswer from '../../Hooks/useAnswer';

const STATES = {
  ready: { icon: <CheckCircleFilled className="text-good!" />, label: 'Ready' },
  down: { icon: <CloseCircleFilled className="text-bad!" />, label: 'Not answering' },
  'not set up': { icon: <MinusCircleOutlined className="text-warn!" />, label: 'Not set up' }
};

export default function Services() {
  const { answer, error, loading, reload } = useAnswer('/api/admin/platform/health');
  if (error) return <LoadError onRetry={reload}>The services could not be checked.</LoadError>;
  if (!answer) return <Skeleton active paragraph={{ rows: 6 }} />;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 max-w-2xl text-ink-soft">What the platform needs to work fully. "Ready" means the settings are filled in. Only the database is actually tried out.</p>
        <Button loading={loading} onClick={reload}>Check again</Button>
      </div>
      <ul className="m-0 list-none divide-y divide-line rounded-xl border border-line bg-panel p-0">
        {answer.health.services.map(({ name, status, detail }) => (
          <li key={name} className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:gap-6">
            <span className="flex w-56 shrink-0 items-center gap-3 font-medium text-ink">{STATES[status].icon}{name}</span>
            <span className="min-w-0 text-ink-soft [overflow-wrap:anywhere]">{status === 'ready' && name !== 'Database' ? STATES[status].label : <><span className="text-ink">{STATES[status].label}.</span> {detail}</>}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
