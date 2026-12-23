'use client';
import { useEffect, useRef, useState } from 'react';
import { Segmented, Skeleton } from 'antd';
import { DRAFT, listenTo, tell } from '@/lib/pagePreview';

const WIDTHS = { phone: 390, computer: 1280 };
const SETTLES = 250;

// The page as visitors would get it, at the real width of a phone or a computer.
export default function PagePreview({ page, siteName, part, startOn = 'computer' }) {
  const [device, setDevice] = useState(startOn);
  const [room, setRoom] = useState(null);
  const [ready, setReady] = useState(false);
  const space = useRef(null);
  const frame = useRef(null);

  useEffect(() => {
    const watch = new ResizeObserver(([{ contentRect: { width, height } }]) => setRoom({ width, height }));
    watch.observe(space.current);
    return () => watch.disconnect();
  }, []);

  useEffect(() => listenTo(() => frame.current?.contentWindow, (message) => message.ready && setReady(true)), []);

  useEffect(() => {
    if (!ready) return undefined;
    const settled = setTimeout(() => tell(frame.current?.contentWindow, { page, siteName, part }), SETTLES);
    return () => clearTimeout(settled);
  }, [ready, page, siteName, part]);

  const width = WIDTHS[device];
  const scale = room ? Math.min(1, room.width / width) : 1;
  return (
    <section aria-label="Preview" className="flex h-full min-h-0 flex-col gap-3">
      <Segmented
        className="self-center" size="large" aria-label="Preview size" value={device} onChange={setDevice}
        options={[{ value: 'computer', label: 'Computer' }, { value: 'phone', label: 'Phone' }]}
      />
      <div ref={space} className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-line bg-sunken">
        {!ready && <div className="absolute inset-0 bg-panel p-8"><Skeleton active title paragraph={{ rows: 8 }} /></div>}
        {room && (
          <iframe
            ref={frame} src={DRAFT} title="Preview of your page" className="absolute top-0 max-w-none border-0 bg-white"
            style={{ width, height: room.height / scale, left: Math.max(0, (room.width - width * scale) / 2), transform: `scale(${scale})`, transformOrigin: 'top left', visibility: ready ? 'visible' : 'hidden' }}
          />
        )}
      </div>
    </section>
  );
}
