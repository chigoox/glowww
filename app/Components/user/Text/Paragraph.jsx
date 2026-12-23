'use client'

import React, { useRef, useEffect, useState } from "react";
import { Button, Drawer, Skeleton } from 'antd';
import { createPortal } from "react-dom";
import { useNode, useEditor } from "@craftjs/core";
import { EditOutlined } from '@ant-design/icons';
import dynamic from 'next/dynamic';
import ContextMenu from "../../utils/context/ContextMenu";
import { useContextMenu } from "../../utils/hooks/useContextMenu";
import useEditorDisplay from "../../utils/context/useEditorDisplay";
import ResizeHandles from "../support/ResizeHandles";
import { useCraftSnap } from "../../utils/craft/useCraftSnap";
import SnapPositionHandle from "../../editor/SnapPositionHandle";
import PortalControls from "../support/PortalControls";
import { NEW_PARAGRAPH, paragraphLook, startsAs, writingLook } from './paragraphLook';

// Only fetched when someone starts writing, so visitors never download it.
const RichEditor = dynamic(() => import('../../ui/RichEditor'), { ssr: false, loading: () => <Skeleton active /> });

export const Paragraph = (given) => {
  const { content, minWidth, minHeight, editorHeight, className, id, title } = startsAs(given);
  const { id: nodeId, connectors: { connect, drag }, actions: { setProp }, selected: isSelected, parent } = useNode((node) => ({
    id: node.id,
    selected: node.events.selected,
    parent: node.data.parent,
  }));
  const { actions: editorActions, query } = useEditor();
  // Snap system (selection + snapping) – mirrors Box/Text pattern
  const { connectors: { snapConnect } } = useCraftSnap(nodeId);
  const { hideEditorUI } = useEditorDisplay();

  const paragraphRef = useRef(null);
  const dragRef = useRef(null); // MOVE handle ref (Craft container drag)
  const [isEditing, setIsEditing] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [boxPosition, setBoxPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  const [currentContent, setCurrentContent] = useState(content); // Track current editing content
  const [isMobilePlacement, setIsMobilePlacement] = useState(false);

  // Track previous parent to detect container changes
  const prevParentRef = useRef(parent);

  // Context menu functionality
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();

  // Function to update box position for portal positioning
  const updateBoxPosition = () => {
    if (paragraphRef.current) {
      const rect = paragraphRef.current.getBoundingClientRect();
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

  // Determine placement (bottom on small screens)
  useEffect(() => {
    const detect = () => setIsMobilePlacement(window.innerWidth < 640);
    detect();
    window.addEventListener('resize', detect);
    return () => window.removeEventListener('resize', detect);
  }, []);

  // Sync currentContent with content prop when not editing
  useEffect(() => {
    if (!isEditing) {
      setCurrentContent(content);
    }
  }, [content, isEditing]);

  // Establish connectors: root uses snapConnect (selection + snapping), MOVE handle uses drag()
  useEffect(() => {
    const establish = () => {
      if (paragraphRef.current) {
        snapConnect(paragraphRef.current);
      }
      if (dragRef.current) {
        drag(dragRef.current);
      }
    };
    establish();
    const timer = setTimeout(establish, 80); // minor delay to ensure DOM settled
    return () => clearTimeout(timer);
  }, [snapConnect, drag, isSelected, isClient]);

  // Detect parent changes and reset position properties
  useEffect(() => {
    // Skip the initial render (when prevParentRef.current is first set)
    if (prevParentRef.current !== null && prevParentRef.current !== parent) {
      // Parent has changed - element was moved to a different container
      console.log(`📦 Paragraph ${nodeId} moved from parent ${prevParentRef.current} to ${parent} - resetting position`);
      
      // Reset position properties to default
      setProp((props) => {
        // Only reset if position properties were actually set
        if (props.top !== undefined || props.left !== undefined || 
            props.right !== undefined || props.bottom !== undefined) {
          console.log('🔄 Resetting position properties after container move');
          props.top = undefined;
          props.left = undefined;
          props.right = undefined;
          props.bottom = undefined;
          // Keep position as relative for normal flow
          props.position = "relative";
        }
      });
    }
    
    // Update the ref for next comparison
    prevParentRef.current = parent;
  }, [parent, nodeId, setProp]);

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


  // Helper function to process values
  const processValue = (value, property) => {
    if (value === undefined || value === null || value === "") return undefined;
    if (typeof value === 'number' && !['opacity', 'zIndex'].includes(property)) {
      return `${value}px`;
    }
    return value;
  };

  // Build computed styles

  const handleEditClick = () => {
    setCurrentContent(content);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (currentContent !== content) setProp(props => { props.content = currentContent; });
    setIsEditing(false);
  };

  return (
    <div
      className={`${isSelected && !hideEditorUI ? 'ring-2 ring-blue-500' : ''} ${isHovered && !hideEditorUI ? 'ring-1 ring-gray-300' : ''} ${className || ''}`}
      ref={(el) => {
        paragraphRef.current = el;
        if (el) {
          snapConnect(el);
        }
      }}
      style={{ ...paragraphLook(given), ...(isEditing && { cursor: 'text' }) }}
      id={id || undefined}
      title={title || undefined}
      onMouseEnter={hideEditorUI ? undefined : () => {
        setIsHovered(true);
        updateBoxPosition();
      }}
      onMouseLeave={hideEditorUI ? undefined : () => setIsHovered(false)}
      onContextMenu={hideEditorUI ? undefined : handleContextMenu}
      onDoubleClick={hideEditorUI ? undefined : handleEditClick}
      // Remove problematic onClick to allow proper Craft.js selection
    >
      {/* Portal controls rendered outside this container to avoid overflow clipping */}
      {isSelected && !isEditing && !hideEditorUI && (
        
        <div>
          <PortalControls
            boxPosition={boxPosition}
            dragRef={dragRef}
            nodeId={nodeId}
            isDragging={isDragging}
            setIsDragging={setIsDragging}
            updateBoxPosition={updateBoxPosition}

            onEditClick={handleEditClick}
            targetRef={paragraphRef}
            editorActions={editorActions}
            craftQuery={query}
            minWidth={typeof minWidth === 'number' ? minWidth : parseInt(minWidth) || 50}
            minHeight={typeof minHeight === 'number' ? minHeight : parseInt(minHeight) || 20}
            onResize={updateBoxPosition}
            onResizeEnd={updateBoxPosition}
          />
   
        </div>
      )}

      {/* Content display or editor (Drawer) */}
      {isEditing ? (
        <Drawer
          title="Edit paragraph"
          open
          onClose={() => setIsEditing(false)}
          placement={isMobilePlacement ? 'bottom' : 'right'}
          width={isMobilePlacement ? '100%' : 520}
          height={isMobilePlacement ? '70vh' : undefined}
          footer={(
            <div className="flex justify-end gap-2 py-1">
              <Button size="large" onClick={() => setIsEditing(false)}>Cancel</Button>
              <Button size="large" type="primary" onClick={handleSaveEdit}>Update paragraph</Button>
            </div>
          )}
        >
          <RichEditor value={currentContent} onChange={setCurrentContent} height={isMobilePlacement ? 300 : editorHeight} />
        </Drawer>
      ) : (
        // Display content when not editing - allow clicks to pass through for selection
        <div
          dangerouslySetInnerHTML={{ __html: content }}
          style={writingLook(hideEditorUI)}
        />
      )}
      
      {/* Context Menu */}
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



// Craft configuration
Paragraph.craft = {
  displayName: "Paragraph",
  props: NEW_PARAGRAPH,
  rules: {
    canDrag: () => true,
    canDrop: () => true,
    canMoveIn: () => false,
    canMoveOut: () => true,
  },
  custom: {
    styleMenu: {
      supportedProps: [
        // Content
        'content',
        
        // Layout & Position
        'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight',
        'display', 'position', 'top', 'right', 'bottom', 'left', 'zIndex',
        
        // Spacing
        'margin', 'padding', 
        
        // Border
        'borderWidth', 'borderStyle', 'borderColor', 'borderRadius',
        
        // Background & Effects
        'backgroundColor', 'boxShadow', 'opacity', 
        
        // Editor Settings
        'editorHeight',
        
        // Attributes
        'className', 'id', 'title',
      ]
    }
  }
};