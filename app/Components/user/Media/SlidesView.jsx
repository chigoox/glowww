'use client';

import { useEffect, useRef, useState } from 'react';
import Player from './Player';
import { NEW_SLIDES, captionPlace } from './slidesLook';
import './slides.css';

const Chevron = ({ d }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

// The slides themselves, the same in the editor and on the page.
export default function SlidesView({ given, still = false }) {
  const slides = (given.slides || []).filter((slide) => slide?.url);
  const [chosen, setChosen] = useState(0);
  const at = Math.min(chosen, Math.max(slides.length - 1, 0));
  // Whoever is reading a slide, or has moved the slides themselves, isn't hurried along.
  const [reading, setReading] = useState(false);
  const [taken, setTaken] = useState(false);
  const [ready, setReady] = useState(false);
  const from = useRef(null);

  const pictures = { ...NEW_SLIDES.imageStyles, ...given.imageStyles };
  const { autoplay: play, controls, loop, muted, ...videos } = { ...NEW_SLIDES.videoStyles, ...given.videoStyles };
  const { backgroundColor, ...captions } = { ...NEW_SLIDES.captionStyles, ...given.captionStyles };

  const last = slides.length - 1;
  // A video keeps its play bar along the bottom.
  const dots = given.showDots && last > 0 && (controls && slides.some(({ type }) => type === 'video') ? 'top' : 'bottom');
  const step = (by) => {
    const to = at + by;
    if (to >= 0 && to <= last) return to;
    return given.infinite ? (to + slides.length) % slides.length : at;
  };
  const move = (to) => { setTaken(true); setChosen(to); };

  useEffect(() => { setReady(true); }, []);

  const turns = given.autoplay && slides.length > 1 && !reading && !taken && step(1) !== at && (slides[at].type !== 'video' || play);
  useEffect(() => {
    if (!turns || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setTimeout(() => setChosen(step(1)), Math.max(Number(given.autoplayInterval) || 0, 1000));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turns, at, given.autoplayInterval]);

  const swipes = given.swipeToSlide && slides.length > 1 && {
    onTouchStart: ({ touches }) => { from.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null; },
    onTouchEnd: ({ changedTouches: [end] }) => {
      if (!from.current) return;
      const [x, y] = [end.clientX - from.current.x, end.clientY - from.current.y];
      from.current = null;
      if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) move(step(x < 0 ? 1 : -1));
    }
  };

  return (
    <div
      role="region" aria-roledescription="slideshow" aria-label={given.title || 'Slideshow'} className="slides" style={{ '--slide-time': `${Number(given.transitionDuration) || 0}ms` }}
      onMouseEnter={() => setReading(true)} onMouseLeave={() => setReading(false)} onFocus={() => setReading(true)} onBlur={() => setReading(false)} {...swipes}
    >
      {slides.map((slide, i) => (
        <div
          key={i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}`} inert={i !== at}
          className={`slide slide-${given.transition || 'slide'}`} data-side={i === at ? undefined : i < at ? 'before' : 'after'}
        >
          {slide.type === 'video'
            ? i === at && <Player src={slide.url} title={slide.alt} {...{ autoplay: play, controls, loop, muted }} look={videos} still={still} />
            // The next picture is fetched ahead of time, once this one is in.
            : <img src={slide.url} alt={slide.alt || ''} loading={i === at || (ready && [step(1), step(-1)].includes(i)) ? undefined : 'lazy'} style={{ width: '100%', height: '100%', display: 'block', ...pictures }} />}
          {slide.caption && (
            <div style={captionPlace(slide.captionPosition, dots)}>
              <div style={{ background: backgroundColor, ...captions }} dangerouslySetInnerHTML={{ __html: slide.caption }} />
            </div>
          )}
        </div>
      ))}
      {given.showArrows && slides.length > 1 && (
        <>
          <button type="button" aria-label="Previous slide" className="slides-move" style={{ left: 12 }} disabled={step(-1) === at} onClick={() => move(step(-1))}><Chevron d="m15 5-7 7 7 7" /></button>
          <button type="button" aria-label="Next slide" className="slides-move" style={{ right: 12 }} disabled={step(1) === at} onClick={() => move(step(1))}><Chevron d="m9 5 7 7-7 7" /></button>
        </>
      )}
      {dots && (
        <div className="slides-dots" style={{ [dots]: 10 }}>
          {slides.map((_, i) => <button key={i} type="button" aria-label={`Show slide ${i + 1}`} aria-current={i === at ? 'true' : undefined} className="slides-dot" onClick={() => move(i)} />)}
        </div>
      )}
    </div>
  );
}
