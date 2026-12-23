'use client'

import React, { useRef, useEffect, useState, useCallback } from "react";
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

export const FlexBox = (given) => {
  const props = startsAs('FlexBox', given);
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

  // DEBUG: Test if programmatic move works and test container switching
  useEffect(() => {
    if (typeof window !== 'undefined' && nodeId) {
      window.testCraftMove = (fromNodeId, toNodeId) => {
        try {
          console.log(`Testing programmatic move: ${fromNodeId} -> ${toNodeId}`);
          editorActions.move(fromNodeId, toNodeId, 0);
          console.log('✅ Programmatic move successful');
          return true;
        } catch (error) {
          console.error('❌ Programmatic move failed:', error);
          return false;
        }
      };

      // Test container switching functionality with improved diagnostics
      window.testContainerSwitching = () => {
        try {
          const nodes = query.getNodes();
          console.log('🔍 Available nodes:', Object.keys(nodes));
          
          // Find all FlexBox containers - use only Craft.js isCanvas() method
          const containers = Object.entries(nodes).filter(([id, node]) => {
            const isBox = node.data.displayName === 'FlexBox';
            const canAcceptDrops = query.node(id).isCanvas();
            
            console.log(`📦 Checking node ${id} (${node.data.displayName}):`, {
              isBox,
              canAcceptDrops,
              hasRules: !!query.node(id).rules,
              canDrop: query.node(id).rules?.canDrop?.() || false,
              canMoveIn: query.node(id).rules?.canMoveIn?.() || false,
            });
            return isBox && canAcceptDrops;
          });
          console.log('📦 Canvas-enabled containers:', containers.map(([id, node]) => id));
          
          // Find all draggable elements (exclude ROOT and containers)
          const elements = Object.entries(nodes).filter(([id, node]) => {
            const isNotRoot = node.data.displayName !== 'Root' && id !== 'ROOT';
            const isNotCanvas = !query.node(id).isCanvas();
            const canBeDragged = query.node(id).rules?.canDrag?.() || false;
            
            return isNotRoot && isNotCanvas && canBeDragged;
          });
          console.log('🔧 Draggable elements:', elements.map(([id, node]) => ({ id, name: node.data.displayName })));
          
          // Additional diagnostics: Check connector status
          window.testConnectors = () => {
            elements.forEach(([id, node]) => {
              const domElement = node.dom;
              if (domElement) {
                console.log(`🔗 Connector status for ${id}:`, {
                  hasDom: !!domElement,
                  hasDataCraftNodeId: domElement.getAttribute('data-craft-node-id'),
                  craftDataAttribute: domElement.getAttribute('data-craft'),
                  classList: Array.from(domElement.classList || [])
                });
              }
            });
          };
          
          if (containers.length >= 2 && elements.length >= 1) {
            const [elementId] = elements[0];
            const [containerId] = containers[1]; // Move to second container
            
            console.log(`🚚 Testing container switch: moving ${elementId} (${nodes[elementId].data.displayName}) to ${containerId} (${nodes[containerId].data.displayName})`);
            editorActions.move(elementId, containerId, 0);
            console.log('✅ Container switching test successful');
            return true;
          } else {
            console.log('❌ Not enough canvas containers or draggable elements for testing', {
              containers: containers.length,
              elements: elements.length
            });
            return false;
          }
        } catch (error) {
          console.error('❌ Container switching test failed:', error);
          return false;
        }
      };
    }
  }, [nodeId, editorActions, query]);

  const cardRef = useRef(null);
  const dragRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [boxPosition, setBoxPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  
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

  // Function to update FlexBox position for portal positioning
  const updateBoxPosition = useCallback(() => {
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      setBoxPosition({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height
      });
    }
  }, []); // No dependencies - cardRef is always stable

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
    // Skip the initial render (when prevParentRef.current is first set)
    if (prevParentRef.current !== null && prevParentRef.current !== parent) {
      if (shouldSkipPositionReset(nodeId)) {
        console.log('⏭️ FlexBox position reset skipped (POS drag active or recent commit)', nodeId);
      } else {
        console.log(`📦 Element ${nodeId} moved from parent ${prevParentRef.current} to ${parent} - checking if position reset is needed`);
        
        // Wait longer than the centered drag positioning (600ms) before resetting
        // This allows useCenteredContainerDrag to apply its centered positioning first
        setTimeout(() => {
          // Check if position was already set by centered drag (absolute position with left/top set)
          const currentNode = query.node(nodeId);
          if (currentNode) {
            const currentProps = currentNode.get().data.props;
            const hasPositioning = currentProps.position === 'absolute' && 
                                  (currentProps.left !== undefined || currentProps.top !== undefined);
            
            if (hasPositioning) {
              console.log('🎯 Absolute positioning detected; skip FlexBox reset');
              return;
            }
          }
          
          // Reset position properties to default only if no positioning was applied
          editorActions.history.throttle(500).setProp(nodeId, (props) => {
            // Only reset if position properties were actually set
            if (props.top !== undefined || props.left !== undefined || 
                props.right !== undefined || props.bottom !== undefined) {
              console.log('🔄 Resetting FlexBox position properties after container move');
              props.top = undefined;
              props.left = undefined;
              props.right = undefined;
              props.bottom = undefined;
              if (props.position !== 'absolute') props.position = 'relative';
            }
          });
        }, 700); // Wait 700ms to ensure centered drag positioning (600ms) completes first
      }
    }
    
    // Update the ref for next comparison
    prevParentRef.current = parent;
  }, [parent, nodeId, setProp, query, editorActions]);

  // Update FlexBox position when selected or hovered changes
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

  // Local resize handler removed; using centralized ResizeHandles logic

  // Handle custom drag for position changes - REPLACED by SnapPositionHandle
  // const handleDragStart = (e) => {
  //   e.stopPropagation();
  //   e.preventDefault();
  //   
  //   const startX = e.clientX;
  //   const startY = e.clientY;
  //   const currentTop = parseInt(top) || 0;
  //   const currentLeft = parseInt(left) || 0;
  //   
  //   setIsDragging(true);
  //   
  //   const handleMouseMove = (moveEvent) => {
  //     const deltaX = moveEvent.clientX - startX;
  //     const deltaY = moveEvent.clientY - startY;
  //     
  //     // Update position using Craft.js throttled setProp for smooth history
  //     editorActions.history.throttle(200).setProp(nodeId, (props) => {
  //       props.left = currentLeft + deltaX;
  //       props.top = currentTop + deltaY;
  //     });
  //   };
  //   
  //   const handleMouseUp = () => {
  //     setIsDragging(false);
  //     document.removeEventListener('mousemove', handleMouseMove);
  //     document.removeEventListener('mouseup', handleMouseUp);
  //   };
  //   
  //   document.addEventListener('mousemove', handleMouseMove);
  //   document.addEventListener('mouseup', handleMouseUp);
  // };

  // Safe min dimension parsing (prevents explicit 0 being coerced to fallback)
  const parseNonNegativeInt = (val) => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const parsed = parseInt(val, 10);
      if (!isNaN(parsed) && parsed >= 0) return parsed;
    }
    return undefined; // caller provides fallback
  };
  const safeMinWidth = parseNonNegativeInt(minWidth) ?? 50;  // 50px fallback
  const safeMinHeight = parseNonNegativeInt(minHeight) ?? 20; // 20px fallback

  return (
    <div
  className={`gl-canvas ${isSelected && !hideEditorUI ? 'ring-2 ring-blue-500' : ''} ${isHovered && !hideEditorUI ? 'ring-1 ring-gray-300' : ''} ${isMultiSelected(nodeId) ? 'ring-2 ring-purple-500 multi-selected-element' : ''} ${className || ''}`}
  data-gl-canvas="true"
  data-component="FlexBox"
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
        <>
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
          
        </>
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
FlexBox.craft = {
  displayName: "FlexBox",
  // Canvas property for containers - MUST BE AT ROOT LEVEL FOR CRAFT.JS
  canvas: true,
  props: NEW_BLOCK.FlexBox,
  rules: {
    canDrag: () => true,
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
      
      // Overflow & Scroll
      'overflow', 'overflowX', 'overflowY', 'resize',
      
      // Spacing - All sides
      'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'marginX', 'marginY',
      'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'paddingX', 'paddingY',
      
      // Border - All sides and properties
      'border', 'borderWidth', 'borderStyle', 'borderColor',
      'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
      'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle',
      'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor',
      'borderCollapse', 'borderSpacing',
      
      // Border Radius - All corners
      'borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius', 
      'borderBottomLeftRadius', 'borderBottomRightRadius',
      
      // Typography
      'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'fontStretch',
      'lineHeight', 'letterSpacing', 'wordSpacing', 'textAlign', 'textDecoration',
      'textTransform', 'textIndent', 'textShadow', 'verticalAlign', 'whiteSpace',
      'wordBreak', 'wordWrap',
      
      // Flexbox Container Properties
      'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'alignContent',
      'gap', 'rowGap', 'columnGap',
      
      // Flexbox Item Properties
      'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'order',
      
      // Colors & Backgrounds
      'color', 'backgroundColor', 'background', 'backgroundImage', 'backgroundSize',
      'backgroundRepeat', 'backgroundPosition', 'backgroundAttachment', 'backgroundClip', 'backgroundOrigin',
      
      // Effects
      'boxShadow', 'opacity', 'transform',
      
      // HTML Attributes
      'id', 'className', 'title', 'hidden', 'tabIndex', 'accessKey',
      'contentEditable', 'draggable', 'spellCheck', 'translate', 'dir', 'lang',
      'role', 'ariaLabel', 'ariaDescribedBy', 'ariaLabelledBy', 
    ]
  }
}
};
