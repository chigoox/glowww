'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useEditor, useNode } from '@craftjs/core';
import { menuItems, pageKeyAt, siteLink } from '@/lib/siteMenu';
import ContextMenu from '../../utils/context/ContextMenu';
import { usePages } from '../../utils/context/PagesContext';
import useEditorDisplay from '../../utils/context/useEditorDisplay';
import { useContextMenu } from '../../utils/hooks/useContextMenu';
import CartDrawer from '../Cart/CartDrawer';
import CartStickyBar from '../Cart/CartStickyBar';
import NavCartButton from '../Cart/NavCartButton';
import PortalControls from '../support/PortalControls';
import useBlockFrame from '../form/useBlockFrame';
import MenuLinks from './MenuLinks';
import PhoneMenu from './PhoneMenu';
import { panelLook } from '@/lib/panelLook';
import { frameStyle, lookOf, phoneLook, phoneRules, px, settled } from './menuStyle';
import './menu.css';

// Only owners open the settings, so visitors never download them.
const MenuSettings = dynamic(() => import('./MenuSettings'), { ssr: false });

const JUSTIFY = { center: 'center', right: 'flex-end' };
const OLD_NAMELESS = 'Brand'; // what every new menu used to say

// The menu of a site: its logo, its pages, a button and the cart. It lists the pages
// the site has, so it never has to be told about a new one.
export const NavBar = (given) => {
  const props = settled(NavBar.craft.props, given);
  const { id, selected, hovered, actions: { setProp } } = useNode((node) => ({ selected: node.events.selected, hovered: node.events.hovered }));
  const { actions: editorActions, query } = useEditor();
  const { hideEditorUI: live } = useEditorDisplay();
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
  const picked = selected && !live;
  const { frameRef, dragRef, box, measure } = useBlockFrame(picked);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const scrolled = useScrolled(props.scrollBehavior, live);

  const { pages, siteName, base, at, openPage } = usePages();
  const go = {
    to: (path) => siteLink(path, { base, pages }) || undefined,
    follow: (event) => { if (!live) event.preventDefault(); }
  };
  const items = menuItems(pages, props);
  const here = openPage || pageKeyAt(pages, at);
  const { logo, ctaButton, cart, layout } = props;
  const buttonTo = go.to(ctaButton.action);
  const logoWords = logo.content && logo.content !== OLD_NAMELESS ? logo.content : siteName || OLD_NAMELESS;

  useEffect(() => {
    if (!live || !cart.enabled || cart.drawer.openOnAdd === false) return undefined;
    const open = () => setCartOpen(true);
    window.addEventListener('glow_cart_item_added', open);
    return () => window.removeEventListener('glow_cart_item_added', open);
  }, [live, cart.enabled, cart.drawer.openOnAdd]);

  const name = `menu-${id.replace(/[^\w-]/g, '')}`;
  const rules = phoneRules(props, name);
  const outline = live ? undefined : selected ? '2px solid #1890ff' : hovered ? '2px solid #40a9ff' : undefined;
  const shape = [`logo-${props.logoPosition}`, props.orientation === 'vertical' && 'is-column', props.scrollBehavior !== 'normal' && 'is-moving'];

  return (
    <>
      <div
        ref={frameRef} id={props.id || undefined}
        className={['site-menu', name, ...shape, props.className].filter(Boolean).join(' ')}
        style={{ ...panelLook(frameStyle(props, { scrolled, live }), props, NavBar.craft.props), ...lookOf(props), outline, outlineOffset: outline && -2 }}
        onContextMenu={live ? undefined : handleContextMenu}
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
            {cart.enabled && <NavCartButton config={cart} onClick={() => { if (live) setCartOpen(true); }} />}
            {ctaButton.show && ctaButton.text && (buttonTo || !live) && <a className="site-menu-button" href={buttonTo} onClick={go.follow}>{ctaButton.text}</a>}
            {props.showMobileMenu && items.length > 0 && <PhoneMenu items={items} here={here} go={go} side={props.mobileMenuPosition} look={phoneLook(props)} live={live} />}
          </div>
        </div>
      </div>

      {live && cart.enabled && (
        <>
          <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} config={cart} />
          {cart.behavior.mobileSticky && !cartOpen && <CartStickyBar accent={cart.style.accent} onOpen={() => setCartOpen(true)} />}
        </>
      )}
      {picked && (
        <PortalControls
          nodeId={id} boxPosition={box} updateBoxPosition={measure} dragRef={dragRef} targetRef={frameRef}
          onEditClick={() => setSettingsOpen(true)} editorActions={editorActions} craftQuery={query}
          minWidth={200} minHeight={40} onResize={measure} onResizeEnd={measure}
        />
      )}
      {!live && <ContextMenu visible={contextMenu.visible} position={{ x: contextMenu.x, y: contextMenu.y }} onClose={closeContextMenu} targetNodeId={id} />}
      {settingsOpen && <MenuSettings settings={props} setProp={setProp} pages={pages} siteName={siteName} onClose={() => setSettingsOpen(false)} />}
    </>
  );
};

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

NavBar.craft = {
  displayName: 'NavBar',
  props: {
    width: '100%', height: 'auto', minHeight: 60, position: 'sticky', top: 0, zIndex: 1000,
    backgroundColor: '#ffffff', borderBottom: '1px solid #e0e0e0', border: '', borderRadius: 0, boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
    layout: {
      padding: { top: 12, right: 24, bottom: 12, left: 24 }, margin: { top: 0, right: 0, bottom: 0, left: 0 },
      gap: 16, containerMaxWidth: 900
    },
    isSafeArea: false, orientation: 'horizontal', scrollBehavior: 'normal',

    navMode: 'top-level', customSelectedPages: [], maxMenuDepth: 2, showHomePage: true, navItemsPosition: 'left',
    navItemStyles: {
      fontFamily: 'Arial, sans-serif', fontSize: 16, fontWeight: '500', color: '#333333', activeColor: '#1890ff', activeBgColor: 'rgba(24, 144, 255, 0.1)',
      hoverBgColor: 'rgba(0,0,0,0.05)', activeFontWeight: '600', padding: '8px 16px', margin: '0 4px', borderRadius: 6, textShadow: ''
    },
    dropdownStyles: {
      backgroundColor: '#ffffff', border: '1px solid #e0e0e0', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', padding: '8px', minWidth: '200px',
      itemColor: '#333333', itemHoverColor: '#1890ff', itemHoverBgColor: 'rgba(24, 144, 255, 0.1)', itemPadding: '8px 12px', itemBorderRadius: 4,
      itemFontSize: 14, itemFontWeight: 'normal'
    },

    logoPosition: 'left',
    logo: { type: 'text', content: '', size: 24, fontFamily: 'Arial, sans-serif', fontWeight: '700', color: '#333333', borderRadius: 0 },
    ctaButton: { show: false, text: 'Book now', action: '' },

    mobileBreakpoint: 768, showMobileMenu: true, mobileMenuPosition: 'right', hideLogoOnMobile: false, hideCtaOnMobile: false, mobileLogoScale: 100,

    cart: {
      enabled: true,
      trigger: { placement: 'navbar', icon: 'shopping-cart', showBadge: true, badgeMode: 'count', iconSize: 20 },
      drawer: { side: 'right', widthDesktop: 420, openOnAdd: true },
      content: { title: 'Your cart', emptyTitle: 'Your cart is empty', emptySubtitle: 'Keep exploring to find something you love.', showPromo: true, showNotes: false, crossSell: true },
      style: { bg: '#ffffff', text: '#222', border: '#f0f0f0', radius: '16px', thumbShape: 'rounded', shadow: 'lg' },
      behavior: { mobileSticky: true }
    },
    className: '', id: ''
  },
  rules: { canDrag: () => true, canDrop: () => true, canMoveIn: () => false, canMoveOut: () => true },
  custom: {
    noMultiSelect: true,
    styleMenu: { supportedProps: ['width', 'height', 'minHeight', 'position', 'top', 'zIndex', 'backgroundColor', 'borderBottom', 'border', 'borderRadius', 'boxShadow', 'className', 'id'] }
  }
};

// Every page saved so far may name this block, though no menu was ever made of them.
export const NavItem = ({ children }) => <>{children}</>;
NavItem.craft = { displayName: 'NavItem', props: {}, rules: { canDrag: () => false, canDrop: () => false, canMoveIn: () => false, canMoveOut: () => false } };
