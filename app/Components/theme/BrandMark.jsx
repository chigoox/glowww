import { Zap } from 'lucide-react';
import { brand } from '@/lib/brand';

export default function BrandMark({ withName = true, size = 32 }) {
  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap" aria-label={withName ? undefined : brand.name}>
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-lg text-white"
        style={{ width: size, height: size, background: `linear-gradient(135deg, ${brand.crimson}, ${brand.crimsonDeep})` }}
        aria-hidden="true"
      >
        <Zap size={size * 0.56} fill="currentColor" strokeWidth={0} />
      </span>
      {withName && <span className="text-base font-semibold text-ink">{brand.name}</span>}
    </span>
  );
}
