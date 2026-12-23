import Link from 'next/link';
import { Alert } from 'antd';
import BrandMark from '@/app/Components/theme/BrandMark';
import Signboards from './Signboards';

// `shopName` goes up on the signboards beside the form as it is typed.
export default function AuthScreen({ title, intro, problem, shopName, children, footer }) {
  const naming = shopName !== undefined;
  return (
    <div className="grid min-h-dvh bg-page lg:grid-cols-[minmax(27rem,2fr)_3fr]">
      <main className="flex flex-col px-5 py-6 sm:px-10 lg:py-8">
        <Link href="/" className="self-start rounded-lg"><BrandMark /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 py-8">
          {naming && <Signboards name={shopName} only="sign" className="grid h-24 rounded-xl lg:hidden" />}
          <div className="flex flex-col gap-2">
            <h1 className="m-0 text-3xl font-semibold tracking-tight text-ink">{title}</h1>
            {intro && <p className="m-0 text-ink-soft">{intro}</p>}
          </div>
          {problem && <Alert type="error" showIcon message={problem} />}
          {children}
          <p className="m-0 text-ink-soft">{footer}</p>
        </div>
      </main>
      <Signboards name={shopName} className="sticky top-0 hidden h-dvh lg:grid" />
    </div>
  );
}
