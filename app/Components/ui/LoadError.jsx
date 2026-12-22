import { Button } from 'antd';

// Something could not be loaded: say what, and offer to try again.
export default function LoadError({ children, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-panel px-5 py-4 text-ink">
      <span className="min-w-0 flex-1">{children}</span>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  );
}
