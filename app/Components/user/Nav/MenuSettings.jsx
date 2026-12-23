'use client';

import React, { useState } from 'react';
import { Button, ColorPicker, Input, InputNumber, Segmented, Select, Switch, Tabs } from 'antd';
import EditorDialog, { Setting, SettingLine } from '../../editor/EditorDialog';
import LinkField from '../../editor/LinkField';
import MediaLibrary from '../../editor/MediaLibrary';

const TOGETHER = 500; // changes this close together are one step to undo

const FONTS = {
  Arial: 'Arial, sans-serif', Helvetica: 'Helvetica, Arial, sans-serif', Verdana: 'Verdana, sans-serif', Tahoma: 'Tahoma, sans-serif',
  'Trebuchet MS': 'Trebuchet MS, sans-serif', 'Arial Black': 'Arial Black, sans-serif', Impact: 'Impact, sans-serif', Georgia: 'Georgia, serif',
  'Times New Roman': 'Times New Roman, serif', Palatino: 'Palatino, serif', Garamond: 'Garamond, serif', 'Courier New': 'Courier New, monospace',
  'Brush Script': 'Brush Script MT, cursive'
};
const fontOptions = Object.entries(FONTS).map(([label, value]) => ({ value, label: <span style={{ fontFamily: value }}>{label}</span> }));
const WEIGHTS = [{ value: '400', label: 'Regular' }, { value: '500', label: 'Medium' }, { value: '600', label: 'Semibold' }, { value: '700', label: 'Bold' }];
const SHADOWS = [{ value: '', label: 'None' }, { value: '0 2px 8px rgba(0,0,0,0.06)', label: 'Soft' }, { value: '0 4px 16px rgba(0,0,0,0.16)', label: 'Strong' }];

export default function MenuSettings({ settings, setProp, pages, siteName, onClose }) {
  // `path` such as 'logo.content'. Older menus saved only part of a group, so the rest
  // is filled in with what is on screen.
  const set = (path, value) => {
    const [group, name, inner] = path.split('.');
    setProp((props) => {
      if (!name) props[group] = value;
      else if (!inner) props[group] = { ...settings[group], ...props[group], [name]: value };
      else props[group] = { ...settings[group], ...props[group], [name]: { ...settings[group][name], ...props[group]?.[name], [inner]: value } };
    }, TOGETHER);
  };
  const tools = { settings, set };
  const tab = (key, label, children) => ({ key, label, children: <div className="flex flex-col gap-5 pb-2">{children}</div> });

  return (
    <EditorDialog title="Menu settings" onClose={onClose}>
      <Tabs
        size="small" className="-mt-3"
        items={[
          tab('pages', 'Pages', <Pages {...tools} pages={pages} />),
          tab('logo', 'Logo', <Logo {...tools} siteName={siteName} />),
          tab('look', 'Look', <Look {...tools} />),
          tab('button', 'Button', <CallButton {...tools} />),
          tab('phones', 'Phones', <Phones {...tools} />),
          tab('cart', 'Cart', <Cart {...tools} />)
        ]}
      />
    </EditorDialog>
  );
}

const read = (settings, path) => path.split('.').reduce((at, name) => at?.[name], settings);
const idOf = (path) => `menu-${path.replace(/\./g, '-')}`;

const Words = ({ settings, set, path, label, help, ...input }) => (
  <Setting id={idOf(path)} label={label} help={help}><Input id={idOf(path)} value={read(settings, path)} onChange={(event) => set(path, event.target.value)} {...input} /></Setting>
);
const OnOff = ({ settings, set, path, label, help, flip }) => (
  <SettingLine id={idOf(path)} label={label} help={help}>
    <Switch id={idOf(path)} checked={flip ? !read(settings, path) : Boolean(read(settings, path))} onChange={(on) => set(path, flip ? !on : on)} />
  </SettingLine>
);
const Color = ({ settings, set, path, label, value, seeThrough }) => (
  <SettingLine id={idOf(path)} label={label}>
    <ColorPicker value={value ?? read(settings, path)} disabledAlpha={!seeThrough} showText onChange={(color) => set(path, seeThrough ? color.toCssString() : color.toHexString())} />
  </SettingLine>
);
const Size = ({ settings, set, path, label, value, min = 0, max, unit = 'px' }) => (
  <SettingLine id={idOf(path)} label={label}>
    <InputNumber id={idOf(path)} className="w-32!" min={min} max={max} suffix={unit} value={parseFloat(value ?? read(settings, path)) || 0} onChange={(size) => size !== null && set(path, size)} />
  </SettingLine>
);
const Choice = ({ settings, set, path, label, options, help }) => (
  <Setting id={idOf(path)} label={label} help={help}>
    <Segmented block aria-labelledby={`${idOf(path)}-label`} value={read(settings, path)} options={options} onChange={(value) => set(path, value)} />
  </Setting>
);
const Pick = ({ settings, set, path, label, options, help }) => (
  <Setting id={idOf(path)} label={label} help={help}>
    <Select id={idOf(path)} value={read(settings, path)} options={options} onChange={(value) => set(path, value)} />
  </Setting>
);

function Pages({ pages, ...tools }) {
  const { settings, set } = tools;
  const others = pages.filter((page) => !page.isHome);
  return (
    <>
      <Pick
        {...tools} path="navMode" label="Pages to list"
        options={[
          { value: 'top-level', label: 'Main pages' }, { value: 'all-pages', label: 'All pages, with the ones under them' }, { value: 'custom', label: 'Only the pages I pick' }
        ]}
        help={settings.navMode === 'custom' ? undefined : 'New pages show up here by themselves'}
      />
      {settings.navMode === 'custom' && (
        <Setting id="menu-customSelectedPages" label="Your pages, in order" help={others.length ? undefined : 'This site has only its home page so far'}>
          <Select
            id="menu-customSelectedPages" mode="multiple" value={settings.customSelectedPages.filter((key) => others.some((page) => page.key === key))}
            options={others.map((page) => ({ value: page.key, label: page.name }))} optionFilterProp="label" placeholder="Pick pages" onChange={(keys) => set('customSelectedPages', keys)}
          />
        </Setting>
      )}
      {settings.navMode === 'all-pages' && (
        <Choice {...tools} path="maxMenuDepth" label="How far down" options={[{ value: 1, label: 'Main pages' }, { value: 2, label: 'One level' }, { value: 3, label: 'Two levels' }]} />
      )}
      <OnOff {...tools} path="showHomePage" label="Show the home page" help="The logo opens it too" />
      <Choice {...tools} path="navItemsPosition" label="Where the links sit" options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Middle' }, { value: 'right', label: 'Right' }]} />
    </>
  );
}

function Logo({ siteName, ...tools }) {
  const { settings: { logo }, set } = tools;
  const [choosing, setChoosing] = useState(false);
  const picture = logo.type === 'image' && /[/.:]/.test(logo.content || '') ? logo.content : '';
  // The words and the picture share one place, so switching between them starts it empty.
  // A menu saved before had its words sized by the picture's width or height.
  const resize = (path, size) => { set(path, size); set('logo.width', ''); set('logo.height', ''); };
  const change = (type) => { set('logo.type', type); if (type !== 'none' && type !== logo.type) set('logo.content', ''); };
  return (
    <>
      <Setting id="menu-logo-type" label="Logo">
        <Segmented block aria-labelledby="menu-logo-type-label" value={logo.type} options={[{ value: 'text', label: 'Words' }, { value: 'image', label: 'Picture' }, { value: 'none', label: 'None' }]} onChange={change} />
      </Setting>
      {logo.type === 'text' && (
        <>
          <Words {...tools} path="logo.content" label="Words" placeholder={siteName} help={siteName && !logo.content ? 'Shows your site’s name until you type something else' : undefined} value={logo.content === 'Brand' ? '' : logo.content} />
          <Pick {...tools} path="logo.fontFamily" label="Font" options={fontOptions} />
          <Choice {...tools} path="logo.fontWeight" label="Weight" options={WEIGHTS} />
          <Size {...tools} path="logo.size" label="Size" min={10} max={80} value={logo.width || logo.height || logo.size} set={resize} />
          <Color {...tools} path="logo.color" label="Color" />
        </>
      )}
      {logo.type === 'image' && (
        <>
          <Setting id="menu-logo-picture" label="Picture">
            <div className="flex items-center gap-3">
              {picture && <img src={picture} alt="Your logo" className="h-12 max-w-40 rounded-lg border border-line object-contain" />}
              <Button id="menu-logo-picture" onClick={() => setChoosing(true)}>{picture ? 'Change picture' : 'Choose a picture'}</Button>
            </div>
          </Setting>
          <Size {...tools} path="logo.height" label="Height" min={16} max={160} />
          <Size {...tools} path="logo.borderRadius" label="Rounded corners" max={80} />
          <MediaLibrary visible={choosing} type="images" title="Choose a logo" onClose={() => setChoosing(false)} onSelect={(item) => set('logo.content', item.url)} />
        </>
      )}
      {logo.type !== 'none' && (
        <Choice {...tools} path="logoPosition" label="Where it sits" options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Middle' }, { value: 'right', label: 'Right' }]} />
      )}
    </>
  );
}

function Look(tools) {
  const { settings, set } = tools;
  return (
    <>
      <Color {...tools} path="backgroundColor" label="Background" seeThrough />
      <Color {...tools} path="navItemStyles.color" label="Links" />
      <Color {...tools} path="navItemStyles.activeColor" label="The open page" />
      <Pick {...tools} path="navItemStyles.fontFamily" label="Font" options={fontOptions} />
      <Choice {...tools} path="navItemStyles.fontWeight" label="Weight" options={WEIGHTS} />
      <Size {...tools} path="navItemStyles.fontSize" label="Text size" min={10} max={40} />
      <Size {...tools} path="layout.gap" label="Space between parts" max={80} />
      <Choice {...tools} path="boxShadow" label="Shadow" options={SHADOWS} />
      <OnOff {...tools} path="isSafeArea" label="Keep it as narrow as the page’s content" />
      {settings.isSafeArea && <Size {...tools} path="layout.containerMaxWidth" label="Widest it gets" min={320} max={2400} />}
      <Setting id="menu-position" label="When people scroll">
        <Select
          id="menu-position" value={settings.position === 'sticky' || settings.position === 'fixed' ? settings.scrollBehavior : 'leaves'}
          options={[
            { value: 'leaves', label: 'It scrolls away with the page' }, { value: 'normal', label: 'It stays in view' }, { value: 'hide-on-scroll', label: 'It hides, and comes back on the way up' },
            { value: 'compact-on-scroll', label: 'It stays in view and gets smaller' }, { value: 'transparent-on-top', label: 'It is see-through until they scroll' }
          ]}
          onChange={(how) => {
            const stays = settings.position === 'sticky' || settings.position === 'fixed';
            if (how === 'leaves') { set('position', 'relative'); set('scrollBehavior', 'normal'); return; }
            if (!stays) set('position', 'sticky');
            set('scrollBehavior', how);
          }}
        />
      </Setting>
    </>
  );
}

function CallButton(tools) {
  const { settings: { ctaButton, navItemStyles }, set } = tools;
  return (
    <>
      <OnOff {...tools} path="ctaButton.show" label="Show a button" help="For the one thing you want people to do" />
      {ctaButton.show && (
        <>
          <Words {...tools} path="ctaButton.text" label="Words" placeholder="Book now" />
          <LinkField id="menu-ctaButton-action" label="Opens" value={ctaButton.action} onChange={(link) => set('ctaButton.action', link)} empty="Visitors see the button once it opens something" />
          <Color {...tools} path="ctaButton.color" label="Color" value={ctaButton.color || navItemStyles.activeColor} />
        </>
      )}
    </>
  );
}

function Phones(tools) {
  const { settings } = tools;
  return (
    <>
      <OnOff {...tools} path="showMobileMenu" label="Fold the links behind a menu button" />
      <Size {...tools} path="mobileBreakpoint" label="On screens narrower than" min={320} max={1400} />
      {settings.showMobileMenu && (
        <Choice {...tools} path="mobileMenuPosition" label="Opens from" options={['left', 'right', 'top', 'bottom'].map((side) => ({ value: side, label: side[0].toUpperCase() + side.slice(1) }))} />
      )}
      <OnOff {...tools} path="hideLogoOnMobile" label="Show the logo" flip />
      {!settings.hideLogoOnMobile && settings.logo.type !== 'none' && <Size {...tools} path="mobileLogoScale" label="Logo size" min={40} max={150} unit="%" />}
      {settings.ctaButton.show && <OnOff {...tools} path="hideCtaOnMobile" label="Show the button" flip />}
    </>
  );
}

function Cart(tools) {
  const { settings: { cart } } = tools;
  return (
    <>
      <OnOff {...tools} path="cart.enabled" label="Show the cart" help="Turn this off if your site sells nothing" />
      {cart.enabled && (
        <>
          <OnOff {...tools} path="cart.trigger.showBadge" label="Count what is in it" />
          <Choice {...tools} path="cart.drawer.side" label="Opens from" options={[{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }]} />
          <OnOff {...tools} path="cart.drawer.openOnAdd" label="Open it when something is added" />
          <OnOff {...tools} path="cart.behavior.mobileSticky" label="Keep the total in view on phones" />
          <Words {...tools} path="cart.content.title" label="Heading" placeholder="Your cart" />
          <Words {...tools} path="cart.content.emptyTitle" label="When it is empty" placeholder="Your cart is empty" />
          <Words {...tools} path="cart.content.emptySubtitle" label="Under that" />
          <OnOff {...tools} path="cart.content.showPromo" label="Take discount codes" />
          <OnOff {...tools} path="cart.content.showNotes" label="Let people leave you a note" />
          <OnOff {...tools} path="cart.content.crossSell" label="Suggest more to buy" />
          <Color {...tools} path="cart.style.bg" label="Background" />
          <Color {...tools} path="cart.style.text" label="Text" />
        </>
      )}
    </>
  );
}
