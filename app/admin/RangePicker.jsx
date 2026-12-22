import { Segmented } from 'antd';

const RANGES = [{ value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }, { value: '90d', label: '90 days' }, { value: '1y', label: 'Year' }];

export default function RangePicker(props) {
  return <Segmented className="self-start" options={RANGES} aria-label="Time to show" {...props} />;
}
