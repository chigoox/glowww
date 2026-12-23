'use client';
import { useDeferredValue, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, message } from 'antd';
import { Check, ChevronDown } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import ExamplePage from '@/app/Components/live/ExamplePage';
import { exampleFor } from '@/lib/examplePages';
import { keepFirstPage } from '@/lib/pageDetails';
import { LOOKS, TRADES, lookFor } from '@/lib/pageLooks';
import { createSite } from '@/lib/siteRequests';

const callsItself = ({ id, label }) => (id === 'other' ? 'small business' : label.toLowerCase());
const blank = 'field-sizing-content max-w-full rounded-t-lg border-0 border-b-4 border-solid border-accent bg-accent-soft px-3 py-1 text-inherit font-inherit leading-tight text-ink outline-offset-2 focus-visible:outline-3 focus-visible:outline-link';

function Looks({ details, change }) {
  const picked = lookFor(details);
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="sr-only">Look</legend>
      <div className="flex flex-wrap gap-2">
        {Object.entries(LOOKS).map(([key, look]) => {
          const { top } = look.paint(key === picked && details.color ? details.color : look.color);
          const { fontFamily, fontWeight } = look.title;
          return (
            <label
              key={key}
              className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-solid border-line px-4 text-lg has-checked:outline-3 has-checked:outline-offset-2 has-checked:outline-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-link"
              style={{ backgroundColor: top.behind, color: top.words, fontFamily, fontWeight }}
            >
              <input type="radio" name="look" value={key} checked={key === picked} className="sr-only" onChange={() => change({ look: key, color: '' })} />
              {look.label}
              {key === picked && <Check size={18} aria-hidden="true" />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Colors({ details, change }) {
  const look = LOOKS[lookFor(details)];
  const color = details.color || look.color;
  return (
    <fieldset className="m-0 flex min-w-0 border-0 p-0">
      <legend className="sr-only">Color</legend>
      {look.colors.map((one, i) => (
        <label key={one} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full has-focus-visible:outline-3 has-focus-visible:outline-link">
          <input type="radio" name="color" value={one} checked={one === color} className="sr-only" onChange={() => change({ color: one })} />
          <span className="sr-only">Color {i + 1}</span>
          <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full border border-solid border-line text-white" style={{ backgroundColor: one }}>
            {one === color && <Check size={18} strokeWidth={3} />}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

// Finish a sentence, get a website: the page below is a real one, drawn as they type.
export default function FirstPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [details, setDetails] = useState({ name: '', trade: 'barber', look: '', color: '' });
  const [starting, setStarting] = useState(false);
  const shown = useDeferredValue(details);
  const nameBox = useRef(null);
  const sentence = useId();
  const change = (some) => setDetails((now) => ({ ...now, ...some }));

  const start = async (event) => {
    event.preventDefault();
    const name = details.name.trim();
    keepFirstPage({ ...details, name, look: lookFor(details) }, window.localStorage);
    if (!user) return router.push('/Signup');
    if (!name) return nameBox.current.focus();
    setStarting(true);
    try {
      const { id } = await createSite({ name });
      router.push(`/Editor/site?site=${id}&start=1`);
    } catch (error) {
      message.error({ content: error.message, duration: 6 });
      setStarting(false);
    }
  };

  return (
    <section>
      <form onSubmit={start} className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pb-8 pt-8 sm:px-6 sm:pt-14">
        <h1 id={sentence} className="m-0 text-lg font-medium text-ink-soft">Finish this sentence and see your website</h1>
        <div role="group" aria-labelledby={sentence} className="text-3xl font-semibold leading-[1.7] tracking-tight text-ink sm:text-5xl sm:leading-[1.65]">
          I’m a{' '}
          <span className="relative inline-flex max-w-full">
            <select aria-label="What you do" value={details.trade} onChange={(e) => change({ trade: e.target.value })} className={`${blank} cursor-pointer appearance-none pr-12!`}>
              {TRADES.map((trade) => <option key={trade.id} value={trade.id} className="bg-panel text-base">{callsItself(trade)}</option>)}
            </select>
            <ChevronDown aria-hidden="true" size={28} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-accent" />
          </span>
          {' '}and my business is called{' '}
          <input
            ref={nameBox} aria-label="Business name" autoComplete="organization" maxLength={50} value={details.name} placeholder={exampleFor(details.trade).name}
            onChange={(e) => change({ name: e.target.value })} className={`${blank} min-w-40 placeholder:text-ink-faint`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <Looks details={details} change={change} />
          <Colors details={details} change={change} />
          <Button type="primary" size="large" htmlType="submit" loading={starting} className="h-12! px-6! max-sm:w-full lg:ml-auto">Start with this page</Button>
        </div>
      </form>
      <ExamplePage details={shown} className="h-[min(46rem,85dvh)] overflow-hidden border-0 border-t border-solid border-line" />
      <p className="m-0 border-0 border-t border-solid border-line bg-panel px-4 py-3 text-center text-sm text-ink-soft">The prices and hours are examples. You put in your own, or leave them out.</p>
    </section>
  );
}
