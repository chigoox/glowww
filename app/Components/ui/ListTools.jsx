import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

// The row above a list: find something in it, narrow it, and take it away.
export default function ListTools({ label, words, onWords, children }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Input
        className="min-w-60! flex-1 sm:max-w-sm"
        allowClear
        prefix={<SearchOutlined aria-hidden="true" />}
        placeholder={label}
        aria-label={label}
        value={words}
        onChange={(event) => onWords(event.target.value)}
      />
      {children}
    </div>
  );
}
