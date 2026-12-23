'use client';

import { useEffect, useState } from 'react';
import { panelLook } from '@/lib/panelLook';
import { menuItems, pageKeyAt, siteLink } from '@/lib/siteMenu';
import MenuLinks from './MenuLinks';
import PhoneMenu from './PhoneMenu';
import { NEW_MENU, frameStyle, lookOf, phoneLook, phoneRules, px, settled } from './menuStyle';
import './menu.css';

const JUSTIFY = { center: 'center', right: 'flex-end' };
const OLD_NAMELESS = 'Brand'; // what every new menu used to say

// The menu of a site: its logo, its pages, a button and, for a shop, `cartButton`. It lists
// the pages the site has, so it never has to be told about a new one. The editor and the
// published page both draw it with this; `frame` is what the editor adds around it.
export default function MenuView({ id, given, site: { pages, siteName, base, at, openPage }, live = true, cartButton, frame: { ref, outline, onContextMenu } = {} }) {
  const props = settled(NEW_MENU, given);
  const scrolled = useScrolled(props.scrollBehavior, live);
  const go = {
    to: (path) => siteLink(path, { base, pages }) || undefined,
    follow: (event) => { if (!live) event.preventDefault(); }
  };
  const items = menuItems(pages, props);
  const here = openPage || pageKeyAt(pages, at);
  const { logo, ctaButton, layout } = props;
  const buttonTo = go.to(ctaButton.action);
  const logoWords = logo.content && logo.content !== OLD_NAMELESS ? logo.content : siteName || OLD_NAMELESS;

  const name = `menu-${id.replace(/[^\w-]/g, '')}`;
  const rules = phoneRules(props, name);
  const shape = [`logo-${props.logoPosition}`, props.orientation === 'vertical' && 'is-column', props.scrollBehavior !== 'normal' && 'is-moving'];

  return (
    <div
      ref={ref} id={props.id || undefined}
      className={['site-menu', name, ...shape, props.className].filter(Boolean).join(' ')}
      style={{ ...panelLook(frameStyle(props, { scrolled, live }), props, NEW_MENU), ...lookOf(props), outline, outlineOffset: outline && -2 }}
      onContextMenu={onContextMenu}
    >
      {rules && <style>{rules}</style>}
      <div className="site-menu-inner" style={{ maxWidth: props.isSafeArea ? px(layout.containerMaxWidth || 1200) : undefined }}>
        {logo.type !== 'none' && (
          <a href={go.to('/')} onClick={go.follow} className="site-menu-logo" style={logoStyle(logo)}>
            {logo.type === 'image' && logo.content && logo.content !== OLD_NAMELESS
              ? <img src={logo.content} alt={siteName || 'Home'} style={logo.width ? { width: `calc(${px(logo.width)} * var(--logo-scale, 1))`, objectFit: 'cover' } : undefined} />
              : logo.type === 'image' ? siteName || OLD_NAMELESS : logoWords}
          </a>
        )}
        <MenuLinks items={items} here={here} go={go} justify={JUSTIFY[props.navItemsPosition]} vertical={props.orientation === 'vertical'} />
        <div className="site-menu-side">
          {cartButton}
          {ctaButton.show && ctaButton.text && (buttonTo || !live) && <a className="site-menu-button" href={buttonTo} onClick={go.follow}>{ctaButton.text}</a>}
          {props.showMobileMenu && items.length > 0 && <PhoneMenu items={items} here={here} go={go} side={props.mobileMenuPosition} look={phoneLook(props)} live={live} />}
        </div>
      </div>
    </div>
  );
}

const logoStyle = (logo) => ({
  fontFamily: logo.fontFamily, fontWeight: logo.fontWeight, color: logo.color,
  backgroundColor: logo.backgroundColor, padding: px(logo.padding), borderRadius: px(logo.borderRadius),
  border: Number(logo.borderWidth) ? `${px(logo.borderWidth)} solid ${logo.borderColor || '#d9d9d9'}` : undefined
});

// What scrolling the page has done to the menu, for the behavior its owner chose.
function useScrolled(behavior, live) {
  const [state, setState] = useState(behavior === 'transparent-on-top' ? 'clear' : '');
  useEffect(() => {
    if (!live || behavior === 'normal') return undefined;
    let last = window.scrollY;
    const look = () => {
      const y = window.scrollY;
      const down = y - last;
      last = y;
      if (behavior === 'compact-on-scroll') setState(y > 80 ? 'small' : '');
      else if (behavior === 'transparent-on-top') setState(y > 10 ? '' : 'clear');
      else if (down > 0 && y > 120) setState('away');
      else if (down < -4 || y <= 120) setState('');
    };
    look();
    window.addEventListener('scroll', look, { passive: true });
    return () => window.removeEventListener('scroll', look);
  }, [behavior, live]);
  return live && behavior !== 'normal' ? state : '';
}
