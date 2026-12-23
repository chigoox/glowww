'use client';

import React, { useEffect, useId, useState } from 'react';
import { Button, ColorPicker, ConfigProvider, Input, InputNumber, Segmented, Select, Slider, Space, Switch, Tooltip } from 'antd';
import {
  AlignCenterOutlined, AlignLeftOutlined, AlignRightOutlined, BorderOuterOutlined, ColumnHeightOutlined, ColumnWidthOutlined, DownOutlined, ItalicOutlined,
  MenuOutlined, PictureOutlined, RadiusSettingOutlined, StrikethroughOutlined, UnderlineOutlined, VerticalAlignBottomOutlined, VerticalAlignMiddleOutlined, VerticalAlignTopOutlined
} from '@ant-design/icons';
import { useEditor } from '@craftjs/core';
import { useMultiSelect } from '../utils/context/MultiSelectContext';
import MediaLibrary from './MediaLibrary';
import { blockName } from '@/lib/blockWords';
import { fontNow, fontOptions } from '@/lib/fonts';
import { colorsOf } from '@/lib/pageColors';
import { partsFor } from '@/lib/stylePanel';
import {
  aligned, alignment, borderNow, columnsOf, cornersNow, drawnAs, gapNow, inUnit, linkName, pictureOf, setBorder, setColumns, setCorners, setGap,
  setPicture, setPlace, setSides, setSize, shared, sidesNow, size, stacked
} from '@/lib/styleValues';

const TOGETHER = 500; // changes this close together are one step to undo

const TITLES = {
  text: 'Text', arrange: 'Layout', background: 'Background', size: 'Size', space: 'Space', border: 'Border and corners',
  effects: 'Effects', place: 'Position', name: 'Name for links'
};
const OPEN_AT_FIRST = ['arrange', 'text', 'background', 'size'];
const HAS_SETTINGS = ['NavBar', 'Form', 'FormInput', 'ShopFlexBox', 'Booking'];

const WEIGHTS = [['300', 'Light'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold'], ['900', 'Black']].map(([value, label]) => ({ value, label }));
const SHADOWS = { none: 'none', soft: '0 2px 8px rgba(0,0,0,0.12)', medium: '0 6px 18px rgba(0,0,0,0.18)', strong: '0 14px 36px rgba(0,0,0,0.3)' };
const FILTERS = { none: 'none', grey: 'grayscale(1)', warm: 'sepia(0.4)', faded: 'contrast(0.8) brightness(1.1)', blurred: 'blur(4px)' };
const SHADOW_NAMES = { none: 'None', soft: 'Soft', medium: 'Medium', strong: 'Strong' };
const FILTER_NAMES = { none: 'None', grey: 'Black and white', warm: 'Warm', faded: 'Faded', blurred: 'Blurred' };

/* Small pieces every part is made of */

const Line = ({ label, id, help, children }) => (
  <div className="flex min-h-11 items-center justify-between gap-3 py-1">
    <span className="min-w-0">
      <label htmlFor={id} id={`${id}-label`} className="text-ink">{label}</label>
      {help && <span className="block text-xs text-ink-soft">{help}</span>}
    </span>
    <span className="flex shrink-0 items-center gap-1">{children}</span>
  </div>
);

const Under = ({ label, id, children }) => (
  <div className="flex flex-col gap-1.5 py-1.5">
    <span id={`${id}-label`} className="text-ink">{label}</span>
    {children}
  </div>
);

const Amount = ({ value, unit = 'px', min = 0, max = 9999, placeholder, onChange, ...input }) => (
  <InputNumber className="w-26!" min={min} max={max} suffix={unit} value={value ?? null} placeholder={value === undefined ? 'Mixed' : placeholder} onChange={(amount) => amount !== null && onChange(amount)} {...input} />
);

const Toggle = ({ label, icon, on, onClick }) => (
  <Tooltip title={label}><Button className="min-w-9!" aria-label={label} aria-pressed={on} type={on ? 'primary' : 'default'} icon={icon} onClick={onClick} /></Tooltip>
);

const icons = (list) => list.map(([value, label, icon]) => ({ value, icon: <span role="img" aria-label={label}>{icon}</span>, title: label }));

const named = (names, current) => [...Object.entries(names).map(([value, label]) => ({ value, label })), ...(current === 'own' ? [{ value: 'own', label: 'Its own', disabled: true }] : [])];

function Color({ value, seeThrough, page, id, onChange }) {
  const [used, setUsed] = useState([]);
  // The picker reads "transparent" as black.
  const none = !value || /^(transparent|inherit|initial|none)$/.test(value);
  return (
    <ColorPicker
      value={none ? null : value} allowClear={Boolean(seeThrough)} showText={(color) => (value === undefined ? 'Mixed' : none || color.toHsb().a === 0 ? (seeThrough ? 'None' : 'Page’s') : color.toHexString())}
      presets={used.length ? [{ label: 'Used on this page', colors: used }] : undefined}
      onOpenChange={(open) => open && setUsed(page.colors())}
      onChange={(color) => onChange(color.toHsb().a === 0 ? 'transparent' : color.toHexString())}
      aria-labelledby={`${id}-label`}
    />
  );
}

// One amount for all four, or one for each.
function FourWays({ label, id, now, names, icon, max, min, onChange }) {
  const [apart, setApart] = useState(false);
  const same = now?.every((amount) => amount === now[0]);
  const open = apart || (now && !same);
  return (
    <div>
      <Line label={label} id={id}>
        <Amount id={id} min={min} max={max} value={now && same ? now[0] : undefined} placeholder={now?.[0] === null ? 'Auto' : undefined} onChange={(amount) => onChange(amount)} />
        <Toggle label={`${label}: ${names.length === 4 && names[0][1].includes(' ') ? 'each corner' : 'each side'}`} icon={icon} on={Boolean(open)} onClick={() => setApart(!open)} />
      </Line>
      {open && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 pb-2">
          {names.map(([name, words], i) => (
            <label key={name} className="flex flex-col gap-1 text-xs text-ink-soft">
              {words}
              <Amount className="w-full!" min={min} max={max} value={now?.[i]} placeholder={now?.[i] === null ? 'Auto' : undefined} onChange={(amount) => onChange(amount, name)} />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
const EDGES = [['Top', 'Top'], ['Right', 'Right'], ['Bottom', 'Bottom'], ['Left', 'Left']];
const CORNERS = [['TopLeft', 'Top left'], ['TopRight', 'Top right'], ['BottomLeft', 'Bottom left'], ['BottomRight', 'Bottom right']];

/* The parts. `now(read)` gives what the picked blocks share, `set` changes them. */

function Layout({ now, set, id }) {
  const stack = now(stacked);
  const { across, down } = now(alignment) || {};
  const sideways = icons([['flex-start', 'Left', <AlignLeftOutlined key="l" />], ['center', 'Center', <AlignCenterOutlined key="c" />], ['flex-end', 'Right', <AlignRightOutlined key="r" />],
    stack === 'across' ? ['space-between', 'Spread out', <ColumnWidthOutlined key="s" />] : ['stretch', 'Fill the width', <MenuOutlined key="f" />]]);
  const upright = icons([['flex-start', 'Top', <VerticalAlignTopOutlined key="t" />], ['center', 'Middle', <VerticalAlignMiddleOutlined key="m" />], ['flex-end', 'Bottom', <VerticalAlignBottomOutlined key="b" />],
    stack === 'down' ? ['space-between', 'Spread out', <ColumnHeightOutlined key="s" />] : ['stretch', 'Fill the height', <ColumnHeightOutlined key="f" />]]);
  return (
    <>
      <Under label="Blocks inside go" id={`${id}-stack`}>
        <Segmented block aria-labelledby={`${id}-stack-label`} value={stack ?? null} options={[{ value: 'down', label: 'Down' }, { value: 'across', label: 'Across' }, { value: 'grid', label: 'Grid' }]} onChange={(to) => set((props) => aligned(props, { stack: to }))} />
      </Under>
      {stack === 'grid' && (
        <Line label="Columns" id={`${id}-columns`} help="Phones fit fewer."><Amount id={`${id}-columns`} unit="" min={1} max={8} value={now(columnsOf)} placeholder="Auto" onChange={(count) => set(() => setColumns(count))} /></Line>
      )}
      <Line label="Left to right" id={`${id}-across`}><Segmented aria-labelledby={`${id}-across-label`} value={across ?? null} options={sideways} onChange={(to) => set((props) => aligned(props, { across: to }))} /></Line>
      <Line label="Top to bottom" id={`${id}-down`}><Segmented aria-labelledby={`${id}-down-label`} value={down ?? null} options={upright} onChange={(to) => set((props) => aligned(props, { down: to }))} /></Line>
      <Line label="Space between" id={`${id}-gap`}><Amount id={`${id}-gap`} max={400} value={now(gapNow)} onChange={(gap) => set((props) => aligned(props, setGap(props, gap)))} /></Line>
      {stack === 'across' && (
        <Line label="Start a new row when full" id={`${id}-wrap`}><Switch id={`${id}-wrap`} checked={now((props) => props.flexWrap === 'wrap') === true} onChange={(on) => set(() => ({ flexWrap: on ? 'wrap' : 'nowrap' }))} /></Line>
      )}
      <Line label="Hide what sticks out" id={`${id}-clip`}><Switch id={`${id}-clip`} checked={now((props) => props.overflow === 'hidden') === true} onChange={(on) => set(() => ({ overflow: on ? 'hidden' : 'visible' }))} /></Line>
    </>
  );
}

const WEIGHT_WORDS = { normal: '400', bold: '700' };
const amountOf = (value) => (Number.isFinite(parseFloat(value)) ? parseFloat(value) : null);

const USES = [{ value: '', label: 'Plain words' }, { value: 1, label: 'Page heading' }, { value: 2, label: 'Section heading' }, { value: 3, label: 'Small heading' }];

function Words({ now, set, id, page, canHead }) {
  const font = now((props) => fontNow(props.fontFamily) || '');
  const line = now((props) => props.textDecoration || 'none');
  const slanted = now((props) => props.fontStyle === 'italic') === true;
  const decorate = (to) => set(() => ({ textDecoration: line === to ? 'none' : to }));
  return (
    <>
      {canHead && <Line label="Used as" id={`${id}-use`} help="For Google and screen readers."><Select className="w-36!" id={`${id}-use`} value={now((props) => Number(props.heading) || '')} placeholder="Mixed" options={USES} onChange={(heading) => set(() => ({ heading }))} /></Line>}
      <Under label="Font" id={`${id}-font`}>
        <Select
          aria-labelledby={`${id}-font-label`} value={font || undefined} placeholder={font === undefined ? 'Mixed' : 'Same as the page'}
          options={font && !fontOptions.some(({ value }) => value === font) ? [{ value: font, label: font }, ...fontOptions] : fontOptions}
          optionRender={({ value, label }) => <span style={{ fontFamily: value }}>{label}</span>}
          onChange={(fontFamily) => set(() => ({ fontFamily }))}
        />
      </Under>
      <Line label="Size" id={`${id}-size`}><Amount id={`${id}-size`} min={6} max={300} value={now((props) => size(props.fontSize).amount)} placeholder="Page’s" onChange={(to) => set(() => ({ fontSize: `${to}px` }))} /></Line>
      <Line label="Thickness" id={`${id}-weight`}>
        <Select className="w-32!" id={`${id}-weight`} value={now((props) => WEIGHT_WORDS[props.fontWeight] || String(props.fontWeight || '400'))} placeholder="Mixed" options={WEIGHTS} onChange={(fontWeight) => set(() => ({ fontWeight }))} />
      </Line>
      <Line label="Color" id={`${id}-color`}><Color id={`${id}-color`} page={page} value={now((props) => props.color || '')} onChange={(color) => set(() => ({ color }))} /></Line>
      <Line label="Align" id={`${id}-align`}>
        <Segmented
          aria-labelledby={`${id}-align-label`} value={now((props) => props.textAlign || 'left') ?? null}
          options={icons([['left', 'Left', <AlignLeftOutlined key="l" />], ['center', 'Center', <AlignCenterOutlined key="c" />], ['right', 'Right', <AlignRightOutlined key="r" />], ['justify', 'Both edges', <MenuOutlined key="j" />]])}
          onChange={(textAlign) => set(() => ({ textAlign }))}
        />
      </Line>
      <Line label="Style" id={`${id}-style`}>
        <Toggle label="Italic" icon={<ItalicOutlined />} on={slanted} onClick={() => set(() => ({ fontStyle: slanted ? 'normal' : 'italic' }))} />
        <Toggle label="Underlined" icon={<UnderlineOutlined />} on={line === 'underline'} onClick={() => decorate('underline')} />
        <Toggle label="Crossed out" icon={<StrikethroughOutlined />} on={line === 'line-through'} onClick={() => decorate('line-through')} />
      </Line>
      <Line label="Line height" id={`${id}-leading`}><Amount id={`${id}-leading`} unit="×" min={0.8} max={4} step={0.1} value={now((props) => (/px|em/.test(props.lineHeight) ? null : amountOf(props.lineHeight)))} placeholder="Auto" onChange={(lineHeight) => set(() => ({ lineHeight }))} /></Line>
      <Line label="Letter spacing" id={`${id}-tracking`}><Amount id={`${id}-tracking`} min={-5} max={50} step={0.5} value={now((props) => amountOf(props.letterSpacing) ?? 0)} onChange={(to) => set(() => ({ letterSpacing: `${to}px` }))} /></Line>
    </>
  );
}

const FITS = [{ value: 'cover', label: 'Fill' }, { value: 'contain', label: 'Whole' }, { value: 'tiles', label: 'Tiles' }];
const fitNow = ({ backgroundRepeat, backgroundSize }) => (/^(no-repeat)?$/.test(backgroundRepeat || '') ? backgroundSize : 'tiles');
const setFit = (fit) => (fit === 'tiles' ? { backgroundSize: 'auto', backgroundRepeat: 'repeat' } : { backgroundSize: fit, backgroundRepeat: 'no-repeat' });
const SPOTS = [['center', 'Middle'], ['top', 'Top'], ['bottom', 'Bottom'], ['left', 'Left'], ['right', 'Right']].map(([value, label]) => ({ value, label }));

function Background({ now, set, id, page, takesPicture }) {
  const [choosing, setChoosing] = useState(false);
  const picture = now(pictureOf);
  return (
    <>
      <Line label="Color" id={`${id}-color`}><Color id={`${id}-color`} seeThrough page={page} value={now((props) => props.background || props.backgroundColor || '')} onChange={(backgroundColor) => set((props) => ({ backgroundColor, ...(props.background && { background: '' }) }))} /></Line>
      {takesPicture && !picture && <Button block icon={<PictureOutlined />} onClick={() => setChoosing(true)}>Add a picture</Button>}
      {takesPicture && picture && (
        <>
          <div className="flex items-center gap-2 py-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={picture} alt="The background picture" className="h-14 w-20 shrink-0 rounded border border-line object-cover" />
            <Button onClick={() => setChoosing(true)}>Change</Button>
            <Button onClick={() => set(() => setPicture(''))}>Remove</Button>
          </div>
          <Under label="Picture size" id={`${id}-fit`}><Segmented block aria-labelledby={`${id}-fit-label`} value={now(fitNow) ?? null} options={FITS} onChange={(fit) => set(() => setFit(fit))} /></Under>
          <Line label="Keep in view" id={`${id}-spot`}><Select className="w-28!" id={`${id}-spot`} value={now((props) => props.backgroundPosition || 'center')} placeholder="Mixed" options={SPOTS} onChange={(backgroundPosition) => set(() => ({ backgroundPosition }))} /></Line>
        </>
      )}
      {choosing && <MediaLibrary visible type="images" title="Choose a background picture" onClose={() => setChoosing(false)} onSelect={(item) => { set(() => setPicture(item.url)); setChoosing(false); }} />}
    </>
  );
}

function OneSize({ label, id, side, now, set, page }) {
  const units = side === 'width' ? ['auto', 'px', '%'] : ['auto', 'px', 'vh'];
  const words = { auto: 'Auto', px: 'px', '%': '%', vh: '% of screen', vw: '% of screen' };
  const saved = now((props) => size(props[side]));
  const unit = saved?.unit;
  const swap = (to) => set((props, block) => setSize(props, side, inUnit(to, page.seen(block.id, side)), to));
  return (
    <Line label={label} id={id}>
      <Space.Compact>
        <InputNumber className="w-18!" id={id} min={0} max={9999} controls={false} value={saved?.amount ?? null} placeholder={saved ? 'Auto' : 'Mixed'} onChange={(amount) => amount !== null && set((props) => setSize(props, side, amount, !unit || unit === 'auto' ? 'px' : unit))} />
        <Select className="w-20!" popupMatchSelectWidth={false} aria-label={`${label} is measured in`} value={unit} placeholder="Mixed" options={[...new Set([...units, unit].filter(Boolean))].map((value) => ({ value, label: words[value] }))} onChange={swap} />
      </Space.Compact>
    </Line>
  );
}

const LIMITS = [['minWidth', 'Narrowest'], ['maxWidth', 'Widest'], ['minHeight', 'Shortest'], ['maxHeight', 'Tallest']];

function Size({ now, set, id, page }) {
  const [limits, setLimits] = useState(false);
  return (
    <>
      <OneSize label="Width" side="width" id={`${id}-width`} now={now} set={set} page={page} />
      <OneSize label="Height" side="height" id={`${id}-height`} now={now} set={set} page={page} />
      <Button type="text" className="px-0! text-link!" aria-expanded={limits} onClick={() => setLimits(!limits)}>{limits ? 'Hide limits' : 'Set limits'}</Button>
      {limits && LIMITS.map(([name, label]) => {
        const saved = now((props) => size(props[name]));
        return (
          <Line key={name} label={label} id={`${id}-${name}`}>
            <InputNumber className="w-26!" id={`${id}-${name}`} min={0} max={99999} suffix={saved && saved.unit !== 'auto' ? saved.unit : 'px'} value={saved?.amount ?? null} placeholder={saved ? 'None' : 'Mixed'} onChange={(amount) => set(() => ({ [name]: amount === null ? '' : `${amount}${!saved || saved.unit === 'auto' ? 'px' : saved.unit}` }))} />
          </Line>
        );
      })}
    </>
  );
}

const Room = ({ now, set, id }) => (
  <>
    <FourWays label="Inside" id={`${id}-in`} names={EDGES} icon={<BorderOuterOutlined />} max={400} now={now((props) => sidesNow(props, 'padding'))} onChange={(amount, side) => set(() => setSides('padding', amount, side))} />
    <FourWays label="Outside" id={`${id}-out`} names={EDGES} icon={<BorderOuterOutlined />} min={-400} max={400} now={now((props) => sidesNow(props, 'margin'))} onChange={(amount, side) => set(() => setSides('margin', amount, side))} />
  </>
);

function Border({ now, set, id, page }) {
  const widths = now((props) => borderNow(props).widths);
  const corners = now((props) => { const [topLeft, topRight, bottomRight, bottomLeft] = cornersNow(props); return [topLeft, topRight, bottomLeft, bottomRight]; });
  return (
    <>
      <FourWays label="Border" id={`${id}-width`} names={EDGES} icon={<BorderOuterOutlined />} max={40} now={widths} onChange={(width, side) => set((props) => setBorder(props, { width, side }))} />
      {(!widths || widths.some(Boolean)) && (
        <>
          <Line label="Color" id={`${id}-color`}><Color id={`${id}-color`} seeThrough page={page} value={now((props) => borderNow(props).color)} onChange={(color) => set((props) => setBorder(props, { color }))} /></Line>
          <Under label="Line" id={`${id}-line`}><Segmented block aria-labelledby={`${id}-line-label`} value={now((props) => borderNow(props).line) ?? null} options={[{ value: 'solid', label: 'Solid' }, { value: 'dashed', label: 'Dashes' }, { value: 'dotted', label: 'Dots' }]} onChange={(line) => set((props) => setBorder(props, { line }))} /></Under>
        </>
      )}
      <FourWays label="Round corners" id={`${id}-corners`} names={CORNERS} icon={<RadiusSettingOutlined />} max={999} now={corners} onChange={(amount, corner) => set(() => setCorners(amount, corner))} />
    </>
  );
}

function Effects({ now, set, id }) {
  const solid = now((props) => Math.round((amountOf(props.opacity) ?? 1) * 100));
  const shadow = now((props) => drawnAs(SHADOWS, props.boxShadow));
  const filter = now((props) => drawnAs(FILTERS, props.filter));
  return (
    <>
      <Line label="Shadow" id={`${id}-shadow`}><Select className="w-36!" id={`${id}-shadow`} value={shadow} placeholder="Mixed" options={named(SHADOW_NAMES, shadow)} onChange={(name) => set(() => ({ boxShadow: SHADOWS[name] }))} /></Line>
      <Line label="Filter" id={`${id}-filter`}><Select className="w-36!" id={`${id}-filter`} value={filter} placeholder="Mixed" options={named(FILTER_NAMES, filter)} onChange={(name) => set(() => ({ filter: FILTERS[name] }))} /></Line>
      <Under label={`See-through${solid === undefined ? '' : `: ${100 - solid}%`}`} id={`${id}-clear`}>
        <Slider className="mx-2! my-1!" ariaLabelledByForHandle={`${id}-clear-label`} min={0} max={100} tooltip={{ open: false }} value={solid === undefined ? 0 : 100 - solid} onChange={(clear) => set(() => ({ opacity: (100 - clear) / 100 }))} />
      </Under>
      <Line label="Turn" id={`${id}-turn`}><Amount id={`${id}-turn`} unit="°" min={-360} max={360} value={now((props) => amountOf(props.rotate) ?? 0)} onChange={(rotate) => set(() => ({ rotate }))} /></Line>
      <Line label="Scale" id={`${id}-scale`}><Amount id={`${id}-scale`} unit="%" min={10} max={500} value={now((props) => Math.round((amountOf(props.scale) ?? 1) * 100))} onChange={(scale) => set(() => ({ scale: scale / 100 }))} /></Line>
    </>
  );
}

const PLACES = [{ value: 'relative', label: 'In line with the page' }, { value: 'absolute', label: 'Placed freely' }, { value: 'sticky', label: 'Stays at the top' }];

function Place({ now, set, id }) {
  const place = now((props) => (/^(static)?$/.test(props.position || '') ? 'relative' : props.position));
  return (
    <>
      <Select aria-label="Position" className="my-1! w-full!" value={place} placeholder="Mixed" options={place && !PLACES.some(({ value }) => value === place) ? [...PLACES, { value: place, label: 'Fixed to the screen', disabled: true }] : PLACES} onChange={(position) => set(() => setPlace(position))} />
      <p className="mb-1! text-xs text-ink-soft">{place === 'absolute' ? 'Sits where you drop it. Phones put it back in line.' : 'Follows the block before it, so nothing overlaps.'}</p>
      {place === 'absolute' && [['left', 'From the left'], ['top', 'From the top']].map(([side, label]) => (
        <Line key={side} label={label} id={`${id}-${side}`}><Amount id={`${id}-${side}`} min={-9999} value={now((props) => size(props[side]).amount)} placeholder="Auto" onChange={(amount) => set(() => ({ [side]: `${amount}px` }))} /></Line>
      ))}
      <Line label="Layer" id={`${id}-layer`} help="Higher sits on top."><Amount id={`${id}-layer`} unit="" min={-10} value={now((props) => amountOf(props.zIndex) ?? 0)} onChange={(zIndex) => set(() => ({ zIndex }))} /></Line>
    </>
  );
}

function LinkName({ now, set, id }) {
  const name = now((props) => props.id || '');
  return (
    <div className="flex flex-col gap-1.5 py-1.5">
      <Input id={id} aria-label="Name for links" value={name} placeholder="prices" onChange={(event) => set(() => ({ id: linkName(event.target.value) }))} />
      <span className="text-xs text-ink-soft">{name ? `Links to #${name} jump to this block.` : 'Give this block a name, and buttons and menu links can jump to it.'}</span>
    </div>
  );
}

const VIEWS = { arrange: Layout, text: Words, background: Background, size: Size, space: Room, border: Border, effects: Effects, place: Place, name: LinkName };

/** The controls for the picked blocks. What they share shows; what differs says "Mixed". */
export function StyleControls({ blocks, change, page, opened = OPEN_AT_FIRST, onOpen = () => {} }) {
  const base = useId();
  const kinds = blocks.map(({ name }) => partsFor(name));
  const shows = (part) => kinds.every((parts) => parts.includes(part));
  const offered = Object.keys(TITLES).filter((part) => (part === 'background' ? shows('color') : part === 'name' ? blocks.length === 1 && shows(part) : shows(part)));
  // A box only passes its text settings on to what's inside, so they can wait.
  const parts = offered.includes('arrange') && offered.includes('text') ? ['arrange', 'background', 'size', 'space', 'text', ...offered.filter((part) => !['arrange', 'background', 'size', 'space', 'text'].includes(part))] : offered;
  const now = (read) => shared(blocks.map(({ props }) => props), read);
  const title = blocks.length === 1 ? blockName(blocks[0]) : `${blocks.length} blocks`;

  return (
    <div className="text-sm">
      <p className="mb-0! truncate border-b border-line px-3 py-2 text-ink-soft" aria-live="polite">Picked: <span className="font-medium text-ink">{title}</span></p>
      {!parts.length && <p className="mb-0! p-3 text-ink-soft">{blocks.length === 1 ? 'This block takes its look from the one around it. Pick that one instead.' : 'These blocks have no settings in common. Pick fewer of them.'}</p>}
      {blocks.length === 1 && HAS_SETTINGS.includes(blocks[0].name) && <p className="mb-0! border-b border-line p-3 text-ink-soft">For its words and buttons, choose EDIT on the block.</p>}
      {parts.map((part) => {
        const View = VIEWS[part];
        const open = opened.includes(part);
        return (
          <section key={part} className="border-b border-line">
            <h3 className="m-0! text-sm">
              <button type="button" className="flex min-h-11 w-full cursor-pointer items-center justify-between border-0 bg-transparent px-3 text-left font-semibold text-ink hover:bg-soft" aria-expanded={open} aria-controls={`${base}-${part}`} onClick={() => onOpen(open ? opened.filter((other) => other !== part) : [...opened, part])}>
                {TITLES[part]}<DownOutlined aria-hidden="true" className={`text-xs text-ink-soft ${open ? 'rotate-180' : ''}`} />
              </button>
            </h3>
            {open && <div id={`${base}-${part}`} className="px-3 pb-3"><View now={now} set={change} page={page} id={`${base}-${part}-is`} takesPicture={shows('picture')} canHead={shows('heading')} /></div>}
          </section>
        );
      })}
    </div>
  );
}

const KEPT = 'ed5-style-panel';

export default function StylePanel({ roomy }) {
  const { selectedNodes, isMultiSelecting } = useMultiSelect();
  const { nodes, picked, actions, query } = useEditor((state) => ({ nodes: state.nodes, picked: state.events.selected }));
  // Worked out here, not in the lines above: those only run again when the page changes, not when another block joins in.
  const blocks = [...(isMultiSelecting && selectedNodes.size ? selectedNodes : picked)].filter((id) => nodes[id])
    .map((id) => { const { name, displayName, custom, props } = nodes[id].data; return { id, name, displayName, custom, props }; });
  // Which parts are open stays the same from block to block, and from day to day.
  const [opened, setOpened] = useState(OPEN_AT_FIRST);
  useEffect(() => {
    try { setOpened(JSON.parse(localStorage.getItem(KEPT)) || OPEN_AT_FIRST); } catch { /* Private windows can refuse. */ }
  }, []);
  const open = (parts) => {
    setOpened(parts);
    try { localStorage.setItem(KEPT, JSON.stringify(parts)); } catch { /* Same. */ }
  };

  if (!blocks.length) return <p className="mb-0! p-3 text-sm text-ink-soft">Pick something on the page to change how it looks.</p>;

  // Several blocks can need different changes for the same result, so each works out its own.
  const change = (make) => {
    const wanted = new Map(blocks.map((block) => [block.id, make(block.props, block)]));
    const ids = blocks.map(({ id }) => id);
    let at = 0;
    actions.history.throttle(TOGETHER).setProp(ids, (props) => { Object.assign(props, wanted.get(ids[at])); at += 1; });
  };
  const page = {
    colors: () => { const { resolver } = query.getOptions(); return colorsOf(query.getNodes(), (name) => resolver[name]?.craft?.props); },
    seen: (id, side) => {
      const dom = query.getNodes()[id]?.dom;
      const around = dom?.parentElement;
      const length = side === 'width' ? 'Width' : 'Height';
      return { block: dom?.[`offset${length}`] || 200, around: around?.[`client${length}`] || 0, screen: window[`inner${length}`] };
    }
  };

  return (
    <ConfigProvider componentSize={roomy ? 'large' : 'middle'}>
      <StyleControls key={blocks.map(({ id }) => id).join()} blocks={blocks} change={change} page={page} opened={opened} onOpen={open} />
    </ConfigProvider>
  );
}
