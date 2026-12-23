'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useEditor, useNode } from '@craftjs/core';
import ContextMenu from '../../utils/context/ContextMenu';
import { usePages } from '../../utils/context/PagesContext';
import useEditorDisplay from '../../utils/context/useEditorDisplay';
import { useContextMenu } from '../../utils/hooks/useContextMenu';
import CartDrawer from '../Cart/CartDrawer';
import CartStickyBar from '../Cart/CartStickyBar';
import NavCartButton from '../Cart/NavCartButton';
import PortalControls from '../support/PortalControls';
import useBlockFrame from '../form/useBlockFrame';
import MenuView from './MenuView';
import { NEW_MENU, settled } from './menuStyle';

// Only owners open the settings, so visitors never download them.
const MenuSettings = dynamic(() => import('./MenuSettings'), { ssr: false });

// The menu block: a MenuView with the cart, and the editor's handles and settings.
export const NavBar = (given) => {
  const props = settled(NEW_MENU, given);
  const { id, selected, hovered, actions: { setProp } } = useNode((node) => ({ selected: node.events.selected, hovered: node.events.hovered }));
  const { actions: editorActions, query } = useEditor();
  const { hideEditorUI: live } = useEditorDisplay();
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
  const picked = selected && !live;
  const { frameRef, dragRef, box, measure } = useBlockFrame(picked);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const site = usePages();
  const { cart } = props;

  useEffect(() => {
    if (!live || !cart.enabled || cart.drawer.openOnAdd === false) return undefined;
    const open = () => setCartOpen(true);
    window.addEventListener('glow_cart_item_added', open);
    return () => window.removeEventListener('glow_cart_item_added', open);
  }, [live, cart.enabled, cart.drawer.openOnAdd]);

  const outline = live ? undefined : selected ? '2px solid #1890ff' : hovered ? '2px solid #40a9ff' : undefined;

  return (
    <>
      <MenuView
        id={id} given={given} site={site} live={live} frame={{ ref: frameRef, outline, onContextMenu: live ? undefined : handleContextMenu }}
        cartButton={cart.enabled && <NavCartButton config={cart} onClick={() => { if (live) setCartOpen(true); }} />}
      />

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
      {settingsOpen && <MenuSettings settings={props} setProp={setProp} pages={site.pages} siteName={site.siteName} onClose={() => setSettingsOpen(false)} />}
    </>
  );
};

NavBar.craft = {
  displayName: 'NavBar',
  props: NEW_MENU,
  rules: { canDrag: () => true, canDrop: () => true, canMoveIn: () => false, canMoveOut: () => true },
  custom: {
    noMultiSelect: true,
    styleMenu: { supportedProps: ['width', 'height', 'minHeight', 'position', 'top', 'zIndex', 'backgroundColor', 'borderBottom', 'border', 'borderRadius', 'boxShadow', 'className', 'id'] }
  }
};

// Every page saved so far may name this block, though no menu was ever made of them.
export const NavItem = ({ children }) => <>{children}</>;
NavItem.craft = { displayName: 'NavItem', props: {}, rules: { canDrag: () => false, canDrop: () => false, canMoveIn: () => false, canMoveOut: () => false } };
