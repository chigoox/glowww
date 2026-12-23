'use client'

import React, { useRef, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNode, useEditor } from "@craftjs/core";
import ContextMenu from "../utils/context/ContextMenu";
import useEditorDisplay from "../utils/craft/useEditorDisplay";
import SnapGridOverlay from "../utils/grid/SnapGridOverlay";
import { useSnapGridCanvas } from "../utils/craft/useCraftSnap";
import MultiSelectBoundingBox from "../utils/selection/MultiSelectBoundingBox";
import { boxAttributes, pageLook, startsAs } from '../user/Layout/boxLook';
import { NEW_BLOCK } from '../user/Layout/newBlock';

export const Root = (given) => {
  const props = startsAs('Root', given);
  const { className, children } = props;
  const { id: nodeId, connectors: { connect, drag }, actions: { setProp }, selected: isSelected } = useNode((node) => ({
    id: node.id,
    selected: node.events.selected,
  }));
  const { actions } = useEditor();

  const RootRef = useRef(null);
  const dragRef = useRef(null);
  const [isClient, setIsClient] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [boxPosition, setBoxPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  const [pageWidth, setPageWidth] = useState(1200);
  // Track full content height of the root canvas so overlays (guides/safe area) span entire scrollable area
  const [rootContentHeight, setRootContentHeight] = useState(typeof window !== 'undefined' ? window.innerHeight : 800);

  useEffect(() => {
//setid props for the root element
    if (RootRef.current) {
      RootRef.current.id = nodeId;
    }
  }, [nodeId]);

  // Use our shared editor display hook
  const { hideEditorUI } = useEditorDisplay();

  // Initialize snap and grid system for canvas
  const { setCanvasRef } = useSnapGridCanvas();

  // Context menu state
  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0 });

  // Handle context menu (right-click)
  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Calculate position to keep menu on screen
    const menuWidth = 320;
    const menuHeight = 500;
    let x = e.clientX;
    let y = e.clientY;
    
    // Adjust if menu would go off right edge
    if (x + menuWidth > window.innerWidth) {
      x = window.innerWidth - menuWidth - 10;
    }
    
    // Adjust if menu would go off bottom edge
    if (y + menuHeight > window.innerHeight) {
      y = window.innerHeight - menuHeight - 10;
    }
    
    // Ensure minimum margins
    x = Math.max(10, x);
    y = Math.max(10, y);
    
    setContextMenu({
      visible: true,
      x: x,
      y: y
    });
  };

  // Close context menu
  const closeContextMenu = () => {
    setContextMenu({ visible: false, x: 0, y: 0 });
  };

  // Function to update box position for portal positioning
  const updateBoxPosition = () => {
    if (RootRef.current) {
      const rect = RootRef.current.getBoundingClientRect();
      setBoxPosition({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height
      });
    }
  };

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Measure & observe root content height so snap guides extend the full length (not just viewport)
  useEffect(() => {
    const el = RootRef.current;
    if (!el) return;

    const measure = () => {
      // Use max of scrollHeight and bounding rect to account for overflow/expansion
      const h = Math.max(el.scrollHeight, el.getBoundingClientRect().height, window.innerHeight);
      setRootContentHeight(h);
      setPageWidth(el.clientWidth);
    };

    measure();

    // Observe size changes
    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => measure());
      resizeObserver.observe(el);
    }

    // Observe DOM mutations that could change height
    const mutationObserver = new MutationObserver(() => measure());
    mutationObserver.observe(el, { childList: true, subtree: true, attributes: true, characterData: false });

    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, []);

  useEffect(() => {
    const connectElements = () => {
      if (RootRef.current) {
        connect(RootRef.current); // Connect for selection
      }
      if (dragRef.current) {
        drag(dragRef.current); // Connect the drag handle for Craft.js dragging
      }
    };

    connectElements();
    
    // Also reconnect when the component is selected
    if (isSelected) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(connectElements, 10);
      return () => clearTimeout(timer);
    }
  }, [connect, drag, isSelected]);

  // Update box position when selected or hovered changes
  useEffect(() => {
    if (isSelected || isHovered) {
      updateBoxPosition();
      
      // Update position on scroll and resize
      const handleScroll = () => updateBoxPosition();
      const handleResize = () => updateBoxPosition();
      
      window.addEventListener('scroll', handleScroll);
      window.addEventListener('resize', handleResize);
      
      return () => {
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener('resize', handleResize);
      };
    }
  }, [isSelected, isHovered]);

  // Handle resize start
  const handleResizeStart = (e, direction) => {
    e.stopPropagation();
    e.preventDefault();
    
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = RootRef.current.getBoundingClientRect();
    const startWidth = rect.width;
    const startHeight = rect.height;
    
    setIsResizing(true);
    
    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      
      let newWidth = startWidth;
      let newHeight = startHeight;
      
      // Calculate new dimensions based on resize direction
      switch (direction) {
        case 'se': // bottom-right
          newWidth = startWidth + deltaX;
          newHeight = startHeight + deltaY;
          break;
        case 'sw': // bottom-left
          newWidth = startWidth - deltaX;
          newHeight = startHeight + deltaY;
          break;
        case 'ne': // top-right
          newWidth = startWidth + deltaX;
          newHeight = startHeight - deltaY;
          break;
        case 'nw': // top-left
          newWidth = startWidth - deltaX;
          newHeight = startHeight - deltaY;
          break;
        case 'e': // right edge
          newWidth = startWidth + deltaX;
          break;
        case 'w': // left edge
          newWidth = startWidth - deltaX;
          break;
        case 's': // bottom edge
          newHeight = startHeight + deltaY;
          break;
        case 'n': // top edge
          newHeight = startHeight - deltaY;
          break;
      }
      
      // Apply minimum constraints
      newWidth = Math.max(newWidth, 50);
      newHeight = Math.max(newHeight, 20);
      
      // Update dimensions using Craft.js setProp
      setProp(props => {
        props.width = Math.round(newWidth);
        props.height = Math.round(newHeight);
      });
    };
    
    const handleMouseUp = () => {
      setIsResizing(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <div
      className={`${false ? 'ring-2 ring-blue-500' : ''} ${false ? 'ring-1 ring-gray-300' : ''} ${className || ''}`}
      ref={(el) => {
        RootRef.current = el;
        setCanvasRef(el); // Initialize snap grid system
      }}
      style={pageLook(props)}
      data-cy="editor-root"
      data-editor="true"
      {...boxAttributes(props, hideEditorUI)}
      onMouseEnter={false ? undefined : () => {
        setIsHovered(true);
        updateBoxPosition();
      }}
      onMouseLeave={hideEditorUI ? undefined : () => setIsHovered(false)}
      onContextMenu={hideEditorUI ? undefined : handleContextMenu}
    >
      {/* Snap Grid Overlay - Only visible in edit mode */}
      {!hideEditorUI && (
        <SnapGridOverlay
          canvasRef={RootRef}
          // Width still tied to viewport; height uses full content so guides span entire scrollable canvas
          canvasWidth={pageWidth}
          canvasHeight={rootContentHeight}
        />
      )}
      
      {/* Shows where blocks can go. The editor says how to start, on top of this. */}
      {!hideEditorUI && React.Children.count(children) === 0 && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-xl" style={{ border: '1.5px dashed #b9b9c3', minHeight: 420 }} />
      )}
      {children}
      
      {/* Context Menu */}
      {/* Hide context menu in preview mode */}
      {!hideEditorUI && (
        <ContextMenu
          visible={contextMenu.visible}
          position={{ x: contextMenu.x, y: contextMenu.y }}
          onClose={closeContextMenu}
          targetNodeId={nodeId}
        />
      )}
      
      {/* Multi-select bounding box - only show in editor mode */}
      {!hideEditorUI && <MultiSelectBoundingBox />}
    </div>
  );
};



// Define default props for Craft.js - these will be the initial values
Root.craft = {
  displayName: "Root",
  // Canvas property for containers - THIS MUST BE AT ROOT LEVEL
  canvas: true,
  props: NEW_BLOCK.Root,
  rules: {
    canDrag: () => false,
    canDrop: () => true,
    canMoveIn: () => true,
    canMoveOut: () => true
  },
   custom: {
  styleMenu: {
    supportedProps: [

      // Layout & Position
      'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight',
      'display', 'position', 'top', 'right', 'bottom', 'left', 'zIndex',
      'visibility', 'float', 'clear', 'boxSizing',
      
       "overflow",
    
      'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'paddingX', 'paddingY',
      
      // Border - All sides and properties
      'border', 'borderWidth', 'borderStyle', 'borderColor',
      'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
      'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle',
      'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor',
      'borderCollapse', 'borderSpacing',
      
 
      // Flexbox Container Properties
      'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'alignContent',
      'gap', 'rowGap', 'columnGap',
      
      // Flexbox Item Properties
      'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'order',
      
      // Colors & Backgrounds
      'color', 'backgroundColor', 'background', 'backgroundImage', 'backgroundSize',
      'backgroundRepeat', 'backgroundPosition', 'backgroundAttachment', 'backgroundClip', 'backgroundOrigin',
      
   
      
      // HTML Attributes
      'id', 'className', 'title', 'hidden', 'tabIndex', 'accessKey',
      'contentEditable', 'draggable', 'spellCheck', 'translate', 'dir', 'lang',
      'role', 'ariaLabel', 'ariaDescribedBy', 'ariaLabelledBy'
    ]
  }
}
};