import Link from 'next/link';
import { Alert } from 'antd';
import ExamplePage from '@/app/Components/live/ExamplePage';
import BrandMark from '@/app/Components/theme/BrandMark';
import Signboards from './Signboards';

// `shopName` goes up beside the form as it is typed: on the page they `started` on
// the home page, or on a signboard for every look.
export default function AuthScreen({ title, intro, problem, shopName, started, children, footer }) {
  const naming = shopName !== undefined;
  return (
    <div className="grid min-h-dvh bg-page lg:grid-cols-[minmax(27rem,2fr)_3fr]">
      <main className="flex flex-col px-5 py-6 sm:px-10 lg:py-8">
        <Link href="/" className="self-start rounded-lg"><BrandMark /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 py-8">
          {naming && <Signboards name={shopName} only={started?.look || 'sign'} color={started?.color} className="grid h-24 rounded-xl lg:hidden" />}
          <div className="flex flex-col gap-2">
            <h1 className="m-0 text-3xl font-semibold tracking-tight text-ink">{title}</h1>
            {intro && <p className="m-0 text-ink-soft">{intro}</p>}
          </div>
          {problem && <Alert type="error" showIcon message={problem} />}
          {children}
          <p className="m-0 text-ink-soft">{footer}</p>
        </div>
      </main>
      {started
        ? <ExamplePage details={{ ...started, name: shopName }} className="sticky top-0 hidden h-dvh overflow-hidden lg:block" />
        : <Signboards name={shopName} className="sticky top-0 hidden h-dvh lg:grid" />}
    </div>
  );
}
