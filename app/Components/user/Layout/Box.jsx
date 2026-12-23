'use client'

import React, { useRef, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNode, useEditor } from "@craftjs/core";
import ContextMenu from "../../utils/context/ContextMenu";
import useEditorDisplay from "../../utils/context/useEditorDisplay";
import { useCraftSnap } from "../../utils/craft/useCraftSnap";
import SnapPositionHandle from "../../editor/SnapPositionHandle";
import { snapGridSystem } from "../../utils/grid/SnapGridSystem";
import { useMultiSelect } from '../../utils/context/MultiSelectContext';
import ResizeHandles from "../support/ResizeHandles";
import PortalControls from "../support/PortalControls";
import { shouldSkipPositionReset } from '../../utils/style/positioning';
import { boxAttributes, boxLook, startsAs } from './boxLook';
import { NEW_BLOCK } from './newBlock';

export const Box = (given) => {
  const props = startsAs('Box', given);
  const { minWidth, minHeight, className, children } = props;
  const { id: nodeId, connectors: { connect, drag }, actions: { setProp }, selected: isSelected, parent } = useNode((node) => ({
    id: node.id,
    selected: node.events.selected,
    parent: node.data.parent,
  }));
  const { actions: editorActions, query } = useEditor();
  
  // Use snap functionality
  const { connectors: { snapConnect, snapDrag } } = useCraftSnap(nodeId);
  
  // Use multi-selection functionality
  const { addToSelection, addToSelectionWithKeys, removeFromSelection, isSelected: isMultiSelected, isMultiSelecting } = useMultiSelect();
  
  // Use our shared editor display hook
  const { hideEditorUI } = useEditorDisplay();



  const cardRef = useRef(null);
  const dragRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [boxPosition, setBoxPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  // Safe numeric min constraints (respect explicit 0 instead of falling back)
  const safeMinWidth = (() => {
    if (typeof minWidth === 'number') return minWidth;
    const parsed = Number.parseInt(minWidth, 10);
    return Number.isFinite(parsed) ? parsed : 50;
  })();
  const safeMinHeight = (() => {
    if (typeof minHeight === 'number') return minHeight;
    const parsed = Number.parseInt(minHeight, 10);
    return Number.isFinite(parsed) ? parsed : 20;
  })();
  
  // Track previous parent to detect container changes
  const prevParentRef = useRef(parent);
  
  // Context menu state
  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0 });

  // Handle context menu (right-click)
  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    // If this element is not already selected, add it to the selection
    if (!isMultiSelected(nodeId)) {
      console.log('🎯 Right-click on unselected element, adding to selection:', nodeId);
      addToSelection(nodeId);
    }
    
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
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      setBoxPosition({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height
      });
    }
  };

  useEffect(() => {
    const connectElements = () => {
      if (cardRef.current) {
        snapConnect(cardRef.current); // Connect for selection with snap functionality
      }
      if (dragRef.current) {
        drag(dragRef.current); // Connect to standard Craft.js drag
      }
    };

    // Always attempt to connect elements
    connectElements();
    
    // Also reconnect when the component is selected or when nodeId changes
    const timer = setTimeout(() => {
      connectElements();
      // Reduce logging frequency for connector re-establishment
      if (Math.random() < 0.1) { // Only log 10% of the time
        console.log('🔗 Connectors re-established for node:', nodeId);
      }
    }, 100); // Give DOM time to settle
    
    return () => clearTimeout(timer);
  }, [snapConnect, drag, isSelected, nodeId]); // Back to standard Craft.js drag

  // Detect parent changes and reset position properties
  useEffect(() => {
    if (prevParentRef.current !== null && prevParentRef.current !== parent) {
      if (shouldSkipPositionReset(nodeId)) {
        console.log('⏭️ Box position reset skipped (POS drag active or recent commit)', nodeId);
      } else {
        console.log(`📦 Element ${nodeId} moved from parent ${prevParentRef.current} to ${parent} - checking if position reset is needed`);
        setTimeout(() => {
          const currentNode = query.node(nodeId);
            if (currentNode) {
              const currentProps = currentNode.get().data.props;
              const hasPositioning = currentProps.position === 'absolute' && (currentProps.left !== undefined || currentProps.top !== undefined);
              if (hasPositioning) {
                console.log('🎯 Position already absolute; skip Box reset');
                return;
              }
            }
            editorActions.history.throttle(500).setProp(nodeId, (props) => {
              if (props.top !== undefined || props.left !== undefined || props.right !== undefined || props.bottom !== undefined) {
                console.log('🔄 Resetting position properties after container move (no absolute positioning detected)');
                props.top = undefined; props.left = undefined; props.right = undefined; props.bottom = undefined;
                if (props.position !== 'absolute') props.position = 'relative';
              }
            });
        }, 700);
      }
    }
    prevParentRef.current = parent;
  }, [parent, nodeId, setProp, query, editorActions]);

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

  return (
    <div
  className={`gl-canvas nodeID-${nodeId} ${isSelected && !hideEditorUI ? 'ring-2 ring-blue-500' : ''} ${isHovered && !hideEditorUI ? 'ring-1 ring-gray-300' : ''} ${isMultiSelected(nodeId) ? 'ring-2 ring-purple-500 multi-selected-element' : ''} ${className || ''}`}
  data-gl-canvas="true"
  data-component="Box"
      ref={cardRef}
      style={boxLook(props)}
      {...boxAttributes(props, hideEditorUI)}
      onMouseEnter={hideEditorUI ? undefined : () => {
        setIsHovered(true);
        updateBoxPosition();
      }}
      onMouseLeave={hideEditorUI ? undefined : () => setIsHovered(false)}
      onClick={(e) => {
        if (!hideEditorUI) {
          if (e.ctrlKey || e.metaKey) {
            e.stopPropagation();
            e.preventDefault();
            console.log('🎯 Ctrl+click detected on:', nodeId);
            // Toggle selection - works even if no previous selection
            if (isMultiSelected(nodeId)) {
              removeFromSelection(nodeId);
            } else {
              addToSelection(nodeId);
            }
          }
          // For regular clicks, let the global handler manage clearing/selecting
        }
      }}
      onContextMenu={hideEditorUI ? undefined : handleContextMenu}
    >
      {/* Portal controls rendered outside this container to avoid overflow clipping (hide in preview mode) */}
      {isSelected && !hideEditorUI && (
        <div>
          <PortalControls
            boxPosition={boxPosition}
            dragRef={dragRef}
            nodeId={nodeId}
            isDragging={isDragging}
            setIsDragging={setIsDragging}
            updateBoxPosition={updateBoxPosition}

            targetRef={cardRef}
                      editorActions={editorActions}
                      craftQuery={query}
                      minWidth={safeMinWidth}
                      minHeight={safeMinHeight}
                      onResize={updateBoxPosition}
                      onResizeEnd={updateBoxPosition}
          />

   

        </div>
        
      )}
      {children}
      
      {/* Context Menu - hide in preview mode */}
      {!hideEditorUI && (
        <ContextMenu
          visible={contextMenu.visible}
          position={{ x: contextMenu.x, y: contextMenu.y }}
          onClose={closeContextMenu}
          targetNodeId={nodeId}
        />
      )}
    </div>
  );
};



// Define default props for Craft.js - these will be the initial values
Box.craft = {
  displayName: "Box",
  // Canvas property for containers - MUST BE AT ROOT LEVEL FOR CRAFT.JS
  canvas: true,
  props: NEW_BLOCK.Box,
  rules: {
    canDrag: () => true,
    canDrop: () => true,
    canMoveIn: () => true,
    canMoveOut: () => true
  },
   custom: {
    styleMenu: {
      supportedProps: ['width', 'height', 'margin', 'padding', 'backgroundColor', 'borderRadius', 'border', 'overflow', 'className', 'html']
    }
  }
};
