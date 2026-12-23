import { PRICING_PLANS } from '@/lib/plans';

export default function Plans() {
  return (
    <section id="plans" className="scroll-mt-16 border-0 border-t border-solid border-line bg-panel">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <h2 className="m-0 text-3xl font-semibold tracking-tight text-ink">Start free, pay when you need more</h2>
        <p className="mb-10 mt-3 max-w-prose text-ink-soft">Every account starts on Free, with no card. You can move to a bigger plan from your dashboard.</p>
        <div className="grid gap-10 md:grid-cols-3 md:gap-8">
          {PRICING_PLANS.map(({ id, name, price, features }) => (
            <div key={id}>
              <h3 className="m-0 text-lg font-semibold text-ink">{name}</h3>
              <p className="mb-5 mt-1 text-ink-soft"><span className="text-4xl font-semibold tracking-tight text-ink">${price}</span>{price > 0 && ' a month'}</p>
              <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-ink-soft marker:text-accent">
                {features.map((feature) => <li key={feature}>{feature}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
