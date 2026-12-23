import { LOOKS, TRADES } from '@/lib/pageLooks';
import '@/app/fonts/fonts.css';

const poleOf = (colors) => `repeating-linear-gradient(135deg, ${colors.map((color, i) => `${color} ${i * 14}px ${(i + 1) * 14}px`).join(', ')})`;

// The looks a website can start in, painted like the front of a shop. Each shows
// `name` in its own lettering, or the work it suits best while there is no name.
// `only` one of them can be shown, in a `color` of its own.
export default function Signboards({ name, only, color, className = '' }) {
  const looks = Object.entries(LOOKS).filter(([key]) => !only || key === only);
  return (
    <div aria-hidden="true" className={`auto-rows-fr overflow-hidden ${className}`}>
      {looks.map(([key, look]) => {
        const { top, pole } = look.paint(color || look.color);
        const { most, wide, ...lettering } = look.title;
        const words = name?.trim() || TRADES.find((trade) => trade.look === key).label;
        return (
          <div key={key} className="relative flex min-h-0 items-center overflow-hidden" style={{ backgroundColor: top.behind, color: top.words, containerType: 'size' }}>
            {pole && <span className="absolute inset-x-0 top-0 h-2.5" style={{ backgroundImage: poleOf(pole) }} />}
            <span className="w-full truncate px-[6cqw]" style={{ ...lettering, lineHeight: 1.25, fontSize: `min(56cqh, ${84 / (Math.max(words.length, 4) * wide)}cqw)` }}>{words}</span>
          </div>
        );
      })}
    </div>
  );
}
