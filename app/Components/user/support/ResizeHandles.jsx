"use client";

import React, { useCallback } from 'react';
import { createPortal } from 'react-dom';
import { snapGridSystem } from '../../utils/grid/SnapGridSystem';
import { meant, pulled, sizeToKeep } from '@/lib/resizing';

const HELD = ['width', 'height', 'left', 'top', 'boxSizing'];

const boxOf = (element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
};
// What a share of the width is a share of: for a placed block the box inside its parent's border,
// for the rest the space inside the padding as well.
const paddingBox = (parent) => {
  const element = parent || document.documentElement;
  const { left, top } = element.getBoundingClientRect();
  return { left: left + element.clientLeft, top: top + element.clientTop, width: element.clientWidth, height: element.clientHeight };
};
const contentBox = (parent) => {
  const box = paddingBox(parent);
  const looks = window.getComputedStyle(parent);
  const gaps = (a, b) => parseFloat(looks[a]) + parseFloat(looks[b]);
  return { ...box, width: box.width - gaps('paddingLeft', 'paddingRight'), height: Math.max(box.height - gaps('paddingTop', 'paddingBottom'), 1) };
};

// Utility to get unified coordinates for mouse/touch events
const getEventCoordinates = (e) => {
  if (e.touches && e.touches.length > 0) {
    return { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY };
  }
  if (e.changedTouches && e.changedTouches.length > 0) {
    return { clientX: e.changedTouches[0].clientX, clientY: e.changedTouches[0].clientY };
  }
  return { clientX: e.clientX, clientY: e.clientY };
};

// Enhanced event handler that works with both mouse and touch
const createUnifiedResizeHandler = (handler) => {
  return (e) => {
    e.stopPropagation();
    
    // For touch events, prevent default to avoid scrolling
    if (e.type.startsWith('touch')) {
      e.preventDefault();
      // Also prevent body scroll during touch drag
      document.body.style.touchAction = 'none';
      document.body.style.overscrollBehavior = 'none';
    }
    
    handler(e);
  };
};

/**
 * Reusable resize handles overlay (portal-based) mirroring Box resize behavior.
 *
 * Props:
 *  - boxPosition: { top, left, width, height } (absolute screen coords via getBoundingClientRect + scroll)
 *  - onResizeStart: (event, direction) => void (legacy external handler; direction in: 'n','s','e','w','ne','nw','se','sw')
 *  - showCorners: boolean (default true)
 *  - showEdges: boolean (default true)
 *  - accentColor: string (primary color for handles) default '#1890ff'
 *  - cornerSize: number (outer square size) default 8
 *  - edgeLength: number (length of edge handle) default 20
 *  - edgeThickness: number (thickness of edge handle) default 8
 *  - portal: boolean (wrap in createPortal to document.body) default true
 *  - zIndex: number (stacking for portal root) default 25
 *  - enableInternalResize: boolean (default true) if true and deps provided, uses internal logic
 *  - nodeId: string (Craft node id) required for internal logic
 *  - targetRef: React ref to element being resized (required for internal logic)
 *  - editorActions: Craft editor actions (editorActions from useEditor())
 *  - craftQuery: Craft query object (query from useEditor())
 *  - minWidth: number (default 50)
 *  - minHeight: number (default 20)
 *  - onResize: (dimensions) => void callback during resize (internal logic only)
 *  - onResizeEnd: (finalDimensions) => void after mouseup (internal logic only)
 */
export const ResizeHandles = ({
  boxPosition,
  onResizeStart,
  showCorners = true,
  showEdges = true,
  accentColor = '#1890ff',
  cornerSize = 8,
  edgeLength = 20,
  edgeThickness = 8,
  portal = true,
  zIndex = 25, // over the page, under the editor’s own bars, panels and menus
  enableInternalResize = true,
  nodeId,
  targetRef,
  editorActions,
  craftQuery,
  minWidth = 50,
  minHeight = 20,
  onResize,
  onResizeEnd,
}) => {
  if (typeof window === 'undefined') return null; // SSR guard
  if (!boxPosition) return null;

  const startResize = useCallback((e, direction) => {
    const block = targetRef?.current;
    if (!enableInternalResize || !nodeId || !block || !editorActions || !craftQuery) {
      onResizeStart?.(e, direction);
      return;
    }
    e.stopPropagation();
    e.preventDefault();

    const { clientX: startX, clientY: startY } = getEventCoordinates(e);
    const from = boxOf(block);
    const least = { width: minWidth, height: minHeight };
    const looks = window.getComputedStyle(block);
    const placed = looks.position === 'absolute' || looks.position === 'fixed';
    const parent = placed ? paddingBox(block.offsetParent) : contentBox(block.parentElement);
    const inside = looks.boxSizing === 'content-box' ? block.offsetHeight - parseFloat(looks.height) : 0;
    // While the handle is held only the picture on screen changes. The page itself changes once, on release.
    const was = Object.fromEntries(HELD.map((name) => [name, block.style[name]]));
    let edge = '';

    const canvas = document.querySelector('[data-editor="true"]');
    if (canvas) {
      const { left, top } = canvas.getBoundingClientRect();
      Object.entries(craftQuery.getNodes()).forEach(([id, node]) => {
        if (id === nodeId || !node.dom) return;
        const other = node.dom.getBoundingClientRect();
        snapGridSystem.registerElement(id, node.dom, { x: other.left - left, y: other.top - top, width: other.width, height: other.height });
      });
    }

    const snapped = (now) => {
      if (!canvas) return now;
      const page = canvas.getBoundingClientRect();
      const left = now.left - page.left;
      const top = now.top - page.top;
      const bounds = { left, top, width: now.width, height: now.height, right: left + now.width, bottom: top + now.height, centerX: left + now.width / 2, centerY: top + now.height / 2 };
      const { snapped: caught, bounds: to } = snapGridSystem.getResizeSnapPosition(nodeId, edge, bounds, now.width, now.height);
      if (!caught) return now;
      const x = (to.width - from.width) * (edge.includes('w') ? -1 : 1);
      const y = (to.height - from.height) * (edge.includes('n') ? -1 : 1);
      return pulled({ edge, from, x, y, least });
    };

    const move = (moveEvent) => {
      const at = getEventCoordinates(moveEvent);
      const by = { x: at.clientX - startX, y: at.clientY - startY };
      edge = meant({ edge: direction, ...by });
      Object.assign(block.style, was);
      if (!edge) return;
      if (moveEvent.cancelable) moveEvent.preventDefault();

      const now = snapped(pulled({ edge, from, ...by, least }));
      block.style.boxSizing = 'border-box';
      if (/[ew]/.test(edge)) block.style.width = `${now.width}px`;
      if (/[ns]/.test(edge)) block.style.height = `${now.height}px`;
      if (placed && edge.includes('w')) block.style.left = `${now.left - parent.left}px`;
      if (placed && edge.includes('n')) block.style.top = `${now.top - parent.top}px`;
      onResize?.({ ...now, direction: edge });
    };

    const letGo = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', letGo);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', letGo);
      document.removeEventListener('touchcancel', letGo);
      document.body.style.touchAction = '';
      document.body.style.overscrollBehavior = '';
      snapGridSystem.clearSnapIndicators();
      setTimeout(() => snapGridSystem.cleanupTrackedElements(), 100);

      const now = boxOf(block);
      Object.assign(block.style, was);
      if (edge) {
        const { height } = craftQuery.node(nodeId).get().data.props;
        const kept = sizeToKeep({ edge, now, parent, placed, inside, height });
        editorActions.setProp(nodeId, (props) => { Object.assign(props, kept); });
      }
      onResizeEnd?.({ width: now.width, height: now.height, aborted: !edge });
    };

    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', letGo);
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', letGo);
    document.addEventListener('touchcancel', letGo);
  }, [enableInternalResize, nodeId, targetRef, editorActions, craftQuery, minWidth, minHeight, onResizeStart, onResize, onResizeEnd]);

  // Check if mobile device for larger handles
  const isMobile = typeof window !== 'undefined' ? window.innerWidth <= 768 : false;
  const mobileCornerSize = isMobile ? Math.max(cornerSize * 2, 20) : cornerSize; // Bigger for mobile
  const mobileEdgeThickness = isMobile ? Math.max(edgeThickness * 2, 16) : edgeThickness; // Bigger for mobile
  const mobileEdgeLength = isMobile ? Math.max(edgeLength * 1.5, 30) : edgeLength; // Longer for mobile

  const handles = (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        pointerEvents: 'none',
        zIndex,
        touchAction: isMobile ? 'none' : 'auto', // Prevent scrolling on mobile
        userSelect: 'none',
        WebkitUserSelect: 'none'
      }}
      data-resize-handles
      data-mobile={isMobile}
    >
      {/* Corner Handles */}
      {showCorners && (
        <>
          {/* NW */}
          <div
            style={cornerStyle(boxPosition.top, boxPosition.left, mobileCornerSize, accentColor, 'nw')}
            onMouseDown={createUnifiedResizeHandler((e) => startResize(e, 'nw'))}
            onTouchStart={createUnifiedResizeHandler((e) => startResize(e, 'nw'))}
            title="Resize"
            data-direction="nw"
          />
          {/* NE */}
            <div
              style={cornerStyle(boxPosition.top, boxPosition.left + boxPosition.width, mobileCornerSize, accentColor, 'ne')}
              onMouseDown={createUnifiedResizeHandler((e) => startResize(e, 'ne'))}
              onTouchStart={createUnifiedResizeHandler((e) => startResize(e, 'ne'))}
              title="Resize"
              data-direction="ne"
            />
          {/* SW */}
          <div
            style={cornerStyle(boxPosition.top + boxPosition.height, boxPosition.left, mobileCornerSize, accentColor, 'sw')}
            onMouseDown={createUnifiedResizeHandler((e) => startResize(e, 'sw'))}
            onTouchStart={createUnifiedResizeHandler((e) => startResize(e, 'sw'))}
            title="Resize"
            data-direction="sw"
          />
          {/* SE */}
          <div
            style={cornerStyle(boxPosition.top + boxPosition.height, boxPosition.left + boxPosition.width, mobileCornerSize, accentColor, 'se')}
            onMouseDown={createUnifiedResizeHandler((e) => startResize(e, 'se'))}
            onTouchStart={createUnifiedResizeHandler((e) => startResize(e, 'se'))}
            title="Resize"
            data-direction="se"
          />
        </>
      )}

      {/* Edge Handles */}
      {showEdges && (
        <>
          {/* North */}
          <div
            style={edgeStyle({
              top: boxPosition.top - (mobileEdgeThickness / 2),
              left: boxPosition.left + (boxPosition.width / 2) - (mobileEdgeLength / 2),
              width: mobileEdgeLength,
              height: mobileEdgeThickness,
              cursor: 'n-resize',
              accentColor,
            })}
            onMouseDown={createUnifiedResizeHandler((e) => startResize(e, 'n'))}
            onTouchStart={createUnifiedResizeHandler((e) => startResize(e, 'n'))}
            title="Resize height"
            data-direction="n"
          />
          {/* South */}
          <div
            style={edgeStyle({
              top: boxPosition.top + boxPosition.height - (mobileEdgeThickness / 2),
              left: boxPosition.left + (boxPosition.width / 2) - (mobileEdgeLength / 2),
              width: mobileEdgeLength,
              height: mobileEdgeThickness,
              cursor: 's-resize',
              accentColor,
            })}
            onMouseDown={createUnifiedResizeHandler((e) => startResize(e, 's'))}
            onTouchStart={createUnifiedResizeHandler((e) => startResize(e, 's'))}
            title="Resize height"
            data-direction="s"
          />
          {/* West */}
          <div
            style={edgeStyle({
              left: boxPosition.left - (mobileEdgeThickness / 2),
              top: boxPosition.top + (boxPosition.height / 2) - (mobileEdgeLength / 2),
              width: mobileEdgeThickness,
              height: mobileEdgeLength,
              cursor: 'w-resize',
              accentColor,
            })}
            onMouseDown={createUnifiedResizeHandler((e) => startResize(e, 'w'))}
            onTouchStart={createUnifiedResizeHandler((e) => startResize(e, 'w'))}
            title="Resize width"
            data-direction="w"
          />
          {/* East */}
          <div
            style={edgeStyle({
              left: boxPosition.left + boxPosition.width - (mobileEdgeThickness / 2),
              top: boxPosition.top + (boxPosition.height / 2) - (mobileEdgeLength / 2),
              width: mobileEdgeThickness,
              height: mobileEdgeLength,
              cursor: 'e-resize',
              accentColor,
            })}
            onMouseDown={createUnifiedResizeHandler((e) => startResize(e, 'e'))}
            onTouchStart={createUnifiedResizeHandler((e) => startResize(e, 'e'))}
            title="Resize width"
            data-direction="e"
          />
        </>
      )}
    </div>
  );

  return portal ? createPortal(handles, document.body) : handles;
};

// Corner style helper
function cornerStyle(top, left, size, accentColor, dir) {
  // Position at exact corner and center using transform so it straddles edges
  return {
    position: 'absolute',
    top: top,
    left: left,
    width: size,
    height: size,
    background: 'white',
    border: `2px solid ${accentColor}`,
    borderRadius: 2,
    cursor: `${dir || 'nw'}-resize`,
    zIndex: 26,
    pointerEvents: 'auto',
    boxSizing: 'border-box',
    transform: 'translate(-50%, -50%)',
    touchAction: 'none', // Prevent scrolling on touch
    userSelect: 'none',
    WebkitUserSelect: 'none'
  };
}

// Edge style helper
function edgeStyle({ top, left, width, height, cursor, accentColor }) {
  return {
    position: 'absolute',
    top,
    left,
    width,
    height,
    background: `rgba(24, 144, 255, 0.3)`, // uses accentColor base tone
    cursor,
    zIndex: 25,
    borderRadius: 4,
    pointerEvents: 'auto',
    boxSizing: 'border-box',
    touchAction: 'none', // Prevent scrolling on touch
    userSelect: 'none',
    WebkitUserSelect: 'none'
  };
}

export default ResizeHandles;
