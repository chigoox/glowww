'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AutoComplete, Button, ColorPicker, Input, Segmented, Select, Upload, message } from 'antd';
import { CheckCircleFilled, DeleteOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { useUploader as uploadTo } from '../../Hooks/useUploader';
import PlanPicker from '../billing/PlanPicker';
import { askServer } from '@/lib/authFetch';
import { buildPage } from '@/lib/pageBuilder';
import { NETWORKS, cannotOpen, recalled, remember, suggestionsFor } from '@/lib/pageDetails';
import { LOOKS, TRADES, lookFor, tradeOf } from '@/lib/pageLooks';
import { readyToSend } from '@/lib/photos';
import { Setting } from './EditorDialog';
import PagePreview from './PagePreview';
import StartFromLink from './StartFromLink';
import '@/app/fonts/fonts.css';

const MOST_PHOTOS = 12;
const HOW_TO_LINK = 'Type a web address, such as example.com/book';
const store = () => (typeof window === 'undefined' ? null : window.localStorage);
const swapped = (list, at, change) => list.map((one, i) => (i === at ? { ...one, ...change } : one));
const without = (list, at) => list.filter((_, i) => i !== at);

/* The parts of the form. `part` is the part of the page the preview moves to. */

const Group = ({ title, note, part, onPart, children }) => (
  <section className="flex flex-col gap-4 border-b border-line py-6 first:pt-1 last:border-0" onFocusCapture={() => onPart(part)}>
    <div>
      <h3 className="mb-0! text-base font-semibold text-ink">{title}</h3>
      {note && <p className="mb-0 mt-1 text-sm text-ink-soft">{note}</p>}
    </div>
    {children}
  </section>
);

const Remove = ({ what, onClick }) => <Button type="text" className="h-11! w-11! shrink-0" aria-label={`Remove ${what}`} title={`Remove ${what}`} icon={<DeleteOutlined />} onClick={onClick} />;

// A list that grows a line at a time. `line(one, set, isNew)` draws the boxes on a line.
function Lines({ list, name, blank, add, onChange, line }) {
  const [fresh, setFresh] = useState(-1);
  const put = (one) => { setFresh(list.length); onChange([...list, one]); };
  return (
    <>
      {list.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {list.map((one, at) => (
            <li key={at} className="flex items-start gap-2">
              {line(one, (change) => onChange(swapped(list, at, change)), at === fresh, at + 1)}
              <Remove what={`${name} ${at + 1}`} onClick={() => { setFresh(-1); onChange(without(list, at)); }} />
            </li>
          ))}
        </ul>
      )}
      <Button size="large" className="self-start" icon={<PlusOutlined />} onClick={() => put(blank)}>{add}</Button>
    </>
  );
}

// The looks as signs with the owner's own name on them, the way each would letter it.
function Looks({ details, change }) {
  const picked = lookFor(details);
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="sr-only">Look</legend>
      {Object.entries(LOOKS).map(([key, look]) => {
        const on = look.paint(key === picked && details.color ? details.color : look.color);
        const { most, wide, ...lettering } = look.title;
        return (
          <label
            key={key}
            className="relative flex h-20 cursor-pointer items-center justify-between gap-4 overflow-hidden rounded-lg border border-line px-4 has-checked:outline-3 has-checked:outline-offset-2 has-checked:outline-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-link"
            style={{ backgroundColor: on.top.behind, color: on.top.words }}
          >
            <input type="radio" name="look" value={key} checked={key === picked} className="sr-only" onChange={() => change({ look: key, color: '' })} />
            {look.pole && <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundImage: `repeating-linear-gradient(135deg, ${on.pole.map((color, i) => `${color} ${i * 10}px ${(i + 1) * 10}px`).join(', ')})` }} />}
            <span aria-hidden="true" className="min-w-0 truncate py-1" style={{ ...lettering, fontSize: Math.min(44, 20 / wide), lineHeight: 1.2 }}>{details.name.trim() || 'Your name'}</span>
            <span className="flex shrink-0 items-center gap-2 text-sm font-medium">{look.label}{key === picked && <CheckCircleFilled aria-hidden="true" />}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

function Colors({ details, change }) {
  const look = LOOKS[lookFor(details)];
  const color = details.color || look.color;
  return (
    <fieldset className="m-0 flex flex-wrap items-center gap-1 border-0 p-0">
      <legend className="mb-1 p-0 font-medium text-ink">Color</legend>
      {look.colors.map((one, i) => (
        <label key={one} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full has-focus-visible:outline-3 has-focus-visible:outline-link">
          <input type="radio" name="color" value={one} checked={one === color} aria-label={`Color ${i + 1} of ${look.colors.length}`} className="sr-only" onChange={() => change({ color: one })} />
          <span aria-hidden="true" className={`h-8 w-8 rounded-full border border-line ${one === color ? 'outline-3 outline-offset-2 outline-accent' : ''}`} style={{ backgroundColor: one }} />
        </label>
      ))}
      <ColorPicker size="large" value={color} disabledAlpha onChange={(next) => change({ color: next.toHexString() })}>
        <Button size="large" className="ml-2" type={look.colors.includes(color) ? 'default' : 'primary'}>Your own color</Button>
      </ColorPicker>
    </fieldset>
  );
}

function Photos({ photos, change }) {
  const [sending, setSending] = useState(0);
  const send = async (file) => {
    setSending((n) => n + 1);
    try {
      const ready = await readyToSend(file).catch(() => { throw Object.assign(new Error(`${file.name} can’t be opened here. Save it as a JPG and add that.`), { known: true }); });
      const address = await uploadTo(ready, 'pages');
      change((now) => ({ photos: [...now.photos, address].slice(0, MOST_PHOTOS) }));
    } catch (error) {
      console.error('Could not add a photo', error);
      message.error({ content: error.known ? error.message : `${file.name} wasn’t added. Check your connection and try again.`, duration: 6 });
    } finally {
      setSending((n) => n - 1);
    }
  };
  return (
    <>
      {photos.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
          {photos.map((src, at) => (
            <li key={src} className="flex flex-col gap-1">
              <img src={src} alt={`Photo ${at + 1}`} className="h-24 w-full rounded-md bg-sunken object-cover" />
              <div className="flex items-center justify-between">
                {at === 0
                  ? <span className="pl-1 text-sm text-ink-soft">Main photo</span>
                  : <Button type="text" className="h-11! px-1!" aria-label={`Make photo ${at + 1} the main photo`} onClick={() => change({ photos: [src, ...without(photos, at)] })}>Make main</Button>}
                <Remove what={`photo ${at + 1}`} onClick={() => change({ photos: without(photos, at) })} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {photos.length < MOST_PHOTOS && (
        <Upload accept="image/*" multiple showUploadList={false} beforeUpload={(file) => { send(file); return Upload.LIST_IGNORE; }}>
          <Button size="large" icon={<UploadOutlined />} loading={sending > 0}>{sending > 0 ? `Adding ${sending} ${sending === 1 ? 'photo' : 'photos'}` : 'Add photos'}</Button>
        </Upload>
      )}
    </>
  );
}

function Writer({ details, change, plan }) {
  const [busy, setBusy] = useState(false);
  const [plans, setPlans] = useState(false);
  const [mine, setMine] = useState(null);
  const free = plan.id === 'free';
  const write = async () => {
    if (free) { setPlans(true); return; }
    setBusy(true);
    try {
      const { intro, about } = await askServer('POST', '/api/ai/page-words', details);
      setMine({ intro: details.intro, about: details.about });
      change({ intro, about });
    } catch (error) {
      console.error('The AI writer failed', error);
      message.error({ content: error.message, duration: 6 });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button size="large" loading={busy} onClick={write}>Write it for me</Button>
        {mine && !busy && <Button size="large" type="text" onClick={() => { change(mine); setMine(null); }}>Put my words back</Button>}
      </div>
      <span className="text-sm text-ink-soft" aria-live="polite">
        {mine ? 'AI wrote this and the line at the top. Check that it’s all true.' : `AI turns your notes into a finished paragraph.${free ? ' It comes with the Pro and Business plans.' : ''}`}
      </span>
      {free && <PlanPicker open={plans} onClose={() => setPlans(false)} currentPlan={plan} reason="The AI writer comes with the Pro and Business plans." />}
    </div>
  );
}

// `change` takes what is different, or works it out from what is there now.
export function Details({ details, change, plan, onPart, siteName }) {
  const words = (key, more) => ({ id: `page-${key}`, size: 'large', value: details[key], onChange: (event) => change({ [key]: event.target.value }), ...more });
  const list = (key) => ({ list: details[key], onChange: (lines) => change({ [key]: lines }) });
  const cell = (label, one, set, key, more) => <Input size="large" aria-label={label} value={one[key] || ''} onChange={(event) => set({ [key]: event.target.value })} {...more} />;
  const { place } = tradeOf(details.trade);
  const group = (part) => ({ part, onPart });
  const suggested = suggestionsFor(details.trade, details.services);
  const badBooking = cannotOpen(details.bookingLink);

  return (
    <div className="flex flex-col">
      <Group title="Start with what you have" note={details.boox ? null : 'Your VoidCard brings your details, links and photos. Boox adds your services, live prices and hours.'} {...group('top')}>
        <StartFromLink details={details} change={change} siteName={siteName} />
      </Group>

      <Group title="Your business" {...group('top')}>
        <Setting id="page-name" label="Name"><Input {...words('name', { maxLength: 60, placeholder: 'Fade Room' })} /></Setting>
        <Setting id="page-trade" label="What you do">
          <Select id="page-trade" size="large" value={details.trade || undefined} placeholder="Choose one" options={TRADES.map(({ id, label }) => ({ value: id, label }))} onChange={(trade) => change({ trade })} />
        </Setting>
        <Setting id="page-intro" label="One line about it" help="Goes under your name, at the top of the page.">
          <Input {...words('intro', { maxLength: 200, placeholder: [place || 'Barber shop', details.address].filter(Boolean).join(' at ') })} />
        </Setting>
      </Group>

      <Group title="Look" note="You can change every color and font later." {...group('top')}>
        <Looks details={details} change={change} />
        <Colors details={details} change={change} />
      </Group>

      {!details.boox && (
        <>
          <Group title="Booking" {...group('top')}>
            <Setting id="page-bookingLink" label="Your booking link" help={badBooking ? <span className="text-bad">{HOW_TO_LINK}</span> : 'From Booksy, Square or wherever you take bookings. Without one, people get a message form.'}>
              <Input {...words('bookingLink', { inputMode: 'url', status: badBooking ? 'error' : undefined, placeholder: 'booksy.com/fade-room' })} />
            </Setting>
          </Group>

          <Group title="Services and prices" {...group('prices')}>
            {suggested.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {suggested.map((name) => <Button key={name} className="h-11!" icon={<PlusOutlined />} onClick={() => change((now) => ({ services: [...now.services, { name }] }))}>{name}</Button>)}
              </div>
            )}
            <Lines
              {...list('services')} name="service" blank={{ name: '' }} add="Add a service"
              line={(one, set, isNew, n) => (
                <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_5rem_5.5rem] gap-2">
                  {cell(`Service ${n}`, one, set, 'name', { placeholder: 'Service', autoFocus: isNew })}
                  {cell(`Price of service ${n}`, one, set, 'price', { placeholder: 'Price', inputMode: 'decimal' })}
                  {cell(`Minutes for service ${n}`, one, set, 'minutes', { placeholder: 'Minutes', inputMode: 'numeric' })}
                </div>
              )}
            />
          </Group>
        </>
      )}

      <Group title="Photos" note="Your work, your space or you. The first one is the big one at the top." {...group('top')}>
        <Photos photos={details.photos} change={change} />
      </Group>

      <Group title="About you" {...group('about')}>
        <Setting id="page-about" label="Your story" help="Who you are, how long you’ve done this, what people come to you for.">
          <Input.TextArea {...words('about', { autoSize: { minRows: 4, maxRows: 10 }, maxLength: 2000 })} />
        </Setting>
        <Writer details={details} change={change} plan={plan} />
      </Group>

      <Group title="Address and hours" {...group('visit')}>
        <Setting id="page-address" label="Address"><Input {...words('address', { autoComplete: 'street-address', placeholder: '12 High Street, Newark' })} /></Setting>
        <Lines
          {...list('hours')} name="hours" blank={{ days: '', times: '' }} add="Add opening hours"
          line={(one, set, isNew, n) => (
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
              {cell(`Days, line ${n}`, one, set, 'days', { placeholder: 'Mon to Fri', autoFocus: isNew })}
              {cell(`Times, line ${n}`, one, set, 'times', { placeholder: '9am to 6pm' })}
            </div>
          )}
        />
      </Group>

      <Group title="Contact" note="Anyone can see these. There is a message form on the page either way." {...group('contact')}>
        <Setting id="page-phone" label="Phone"><Input {...words('phone', { type: 'tel', autoComplete: 'tel' })} /></Setting>
        <Setting id="page-email" label="Email"><Input {...words('email', { type: 'email', autoComplete: 'email' })} /></Setting>
        {details.card && (
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 text-sm text-ink-soft">People can press “Save my contact” to put you in their phone. It uses your VoidCard, so it’s always up to date.</span>
            <Button size="large" aria-label="Remove the “Save my contact” button" onClick={() => change({ card: '' })}>Remove</Button>
          </div>
        )}
        <Lines
          {...list('links')} name="link" blank={{ label: '', to: '' }} add="Add a social link"
          line={(one, set, isNew, n) => {
            const bad = cannotOpen(one.to, one.label);
            return (
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="grid grid-cols-2 gap-2">
                  <AutoComplete size="large" aria-label={`Name of link ${n}`} value={one.label} placeholder="Instagram" autoFocus={isNew} options={NETWORKS.map((value) => ({ value }))} filterOption={(typed, option) => option.value.toLowerCase().includes(typed.toLowerCase())} onChange={(label) => set({ label: label || '' })} />
                  {cell(`Address of link ${n}`, one, set, 'to', { placeholder: '@faderoom', status: bad ? 'error' : undefined })}
                </div>
                {bad && <span className="text-sm text-bad">{HOW_TO_LINK}</span>}
              </div>
            );
          }}
        />
      </Group>
    </div>
  );
}

// Starts a page from what somebody says about their business. `onPick` gets it as text.
export default function PageBuilder({ siteId, siteName, plan, onPick }) {
  const [details, setDetails] = useState(() => recalled(siteId, siteName, store()));
  const [part, setPart] = useState('top');
  const [wide, setWide] = useState(true);
  const [showing, setShowing] = useState('details');
  const form = useRef(null);
  const change = (next) => setDetails((now) => ({ ...now, ...(typeof next === 'function' ? next(now) : next) }));
  const page = useMemo(() => buildPage(details), [details]);
  const name = details.name.trim();

  useEffect(() => remember(siteId, details, store()), [siteId, details]);
  useEffect(() => {
    const roomy = window.matchMedia('(min-width: 1024px)');
    const look = () => setWide(roomy.matches);
    look();
    roomy.addEventListener('change', look);
    return () => roomy.removeEventListener('change', look);
  }, []);

  const use = () => {
    if (name) { onPick(JSON.stringify(page)); return; }
    setShowing('details');
    message.error('Type the name of your business first.');
    form.current?.querySelector('#page-name')?.focus();
  };

  return (
    <div className="flex h-[calc(100dvh-13rem)] min-h-96 flex-col gap-3">
      {!wide && <Segmented block size="large" aria-label="Show" value={showing} onChange={setShowing} options={[{ value: 'details', label: 'Details' }, { value: 'preview', label: 'Preview' }]} />}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-8 lg:grid-cols-[27rem_minmax(0,1fr)]">
        <div className={`min-h-0 flex-col ${wide || showing === 'details' ? 'flex' : 'hidden'}`}>
          <div ref={form} className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
            <p className="mb-4 mt-0 text-ink-soft">Fill in what you like. Anything you skip is left off the page.</p>
            <Details details={details} change={change} plan={plan} onPart={setPart} siteName={siteName} />
          </div>
        </div>
        {(wide || showing === 'preview') && <PagePreview page={page} siteName={name} part={part} startOn={wide ? 'computer' : 'phone'} />}
      </div>
      <div className="flex justify-end border-t border-line pt-3"><Button type="primary" size="large" onClick={use}>Use this page</Button></div>
    </div>
  );
}
