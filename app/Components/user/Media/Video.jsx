'use client'

import React, { useRef, useEffect, useState, useCallback } from "react";
import { useNode, useEditor } from "@craftjs/core";
import { createPortal } from 'react-dom';
import { PlayCircleOutlined } from '@ant-design/icons';
import MediaLibrary from '../../editor/MediaLibrary';
import ContextMenu from "../../utils/context/ContextMenu";
import { useContextMenu } from "../../utils/hooks/useContextMenu";
import useEditorDisplay from "../../utils/craft/useEditorDisplay";
import { useMultiSelect } from '../../utils/context/MultiSelectContext';
import SnapPositionHandle from '../../editor/SnapPositionHandle';
import { useCraftSnap } from "../../utils/craft/useCraftSnap";
import ResizeHandles from "../support/ResizeHandles";
import PortalControls from "../support/PortalControls";
import { filledIn } from '@/lib/blockStyle';
import { videoOf } from '@/lib/videoLinks';
import Player from './Player';
import { NEW_VIDEO, screenLook, videoLook } from './videoLook';

export const Video = (given) => {
  const props = filledIn(NEW_VIDEO, given);
  const { videoSrc, minWidth, minHeight, className, id, title } = props;
  const { id: nodeId, connectors: { connect, drag }, actions: { setProp }, selected: isSelected, parent } = useNode((node) => ({
    id: node.id,
    selected: node.events.selected,
    parent: node.data.parent,
  }));
  const { actions: editorActions, query } = useEditor();

  const videoRef = useRef(null);
  const dragRef = useRef(null);
  const [isClient, setIsClient] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [boxPosition, setBoxPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  const [showMediaLibrary, setShowMediaLibrary] = useState(false);
  
  // Track previous parent to detect container changes
  const prevParentRef = useRef(parent);
  
  // Use our shared editor display hook
  const { hideEditorUI } = useEditorDisplay();

  // Multi-selection hook
  const { isSelected: isMultiSelected, toggleSelection } = useMultiSelect();

  // Snap functionality like GridBox
  const { connectors: { snapConnect, snapDrag } } = useCraftSnap(nodeId);

  // Context menu functionality
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();

  // Function to update box position for portal positioning
  const updateBoxPosition = useCallback(() => {
    if (videoRef.current) {
      const rect = videoRef.current.getBoundingClientRect();
      setBoxPosition({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height
      });
    }
  }, []);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    const connectElements = () => {
      if (videoRef.current) {
        snapConnect(videoRef.current); // Connect for selection with snap functionality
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
        console.log('🔗 Connectors re-established for Video node:', nodeId);
      }
    }, 100); // Give DOM time to settle
    
    return () => clearTimeout(timer);
  }, [snapConnect, drag, isSelected, nodeId]); // Exact same dependencies as working components

  // Detect parent changes and reset position properties with GridBox-style logic
  useEffect(() => {
    // Skip the initial render (when prevParentRef.current is first set)
    if (prevParentRef.current !== null && prevParentRef.current !== parent) {
      // Parent has changed - element was moved to a different container
      console.log(`📦 Video ${nodeId} moved from parent ${prevParentRef.current} to ${parent} - checking if position reset is needed`);
      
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
            console.log('🎯 Video position already set by centered drag system, skipping reset');
            return; // Don't reset if centered positioning was applied
          }
        }
        
        // Reset position properties to default only if no positioning was applied
        setProp((props) => {
          // Only reset if position properties were actually set
          if (props.top !== undefined || props.left !== undefined || 
              props.right !== undefined || props.bottom !== undefined) {
            console.log('🔄 Resetting Video position properties after container move (no centered positioning detected)');
            props.top = undefined;
            props.left = undefined;
            props.right = undefined;
            props.bottom = undefined;
            // Keep position as relative for normal flow
            props.position = "relative";
          }
        });
      }, 700); // Wait 700ms to ensure centered drag positioning (600ms) completes first
    }
    
    // Update the ref for next comparison
    prevParentRef.current = parent;
  }, [parent, nodeId, setProp, query]);

  // Update box position when selected or hovered changes
  useEffect(() => {
    if (isSelected || isHovered) {
      updateBoxPosition();
      
      const handleScroll = () => updateBoxPosition();
      const handleResize = () => updateBoxPosition();
      
      window.addEventListener('scroll', handleScroll);
      window.addEventListener('resize', handleResize);
      
      return () => {
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener('resize', handleResize);
      };
    }
  }, [isSelected, isHovered, updateBoxPosition]);




  // Handle media selection from library
  const handleMediaSelect = (item, itemType) => {
    if (itemType === 'video') {
      setProp(props => {
        props.videoSrc = item.url;
        props.videoType = item.isExternal ? "url" : "file";
        if (item.name) props.title = item.name;
      });
    }
  };

  return (
    <div
      className={`${isSelected && !hideEditorUI ? 'ring-2 ring-blue-500' : ''} ${isHovered && !hideEditorUI ? 'ring-1 ring-gray-300' : ''} ${isMultiSelected(nodeId) ? 'ring-2 ring-purple-500 multi-selected-element' : ''} ${className || ''}`}
      ref={videoRef}
      style={videoLook(given)}
      id={id || undefined}
      title={title || undefined}
      onClick={(e) => {
        if (!hideEditorUI) {
          // Prevent selection during resize operations
          if (isResizing) {
            e.stopPropagation();
            e.preventDefault();
            return;
          }
          
          if (e.ctrlKey || e.metaKey) {
            e.stopPropagation();
            e.preventDefault();
            toggleSelection(nodeId);
          }
        }
      }}
      onMouseEnter={hideEditorUI ? undefined : () => {
        setIsHovered(true);
        updateBoxPosition();
      }}
      onMouseLeave={hideEditorUI ? undefined : () => setIsHovered(false)}
      onContextMenu={hideEditorUI ? undefined : handleContextMenu}
    >
      {/* Portal controls rendered outside this container - hide in preview mode */}
      {isClient && isSelected && !hideEditorUI && (
        <div>
          <PortalControls
          boxPosition={boxPosition}
          dragRef={dragRef}
          nodeId={nodeId}
          isDragging={isDragging}
          setIsDragging={setIsDragging}
          updateBoxPosition={updateBoxPosition}

          onEditClick={() => setShowMediaLibrary(true)}
          targetRef={videoRef}
          editorActions={editorActions}
          craftQuery={query}
          minWidth={typeof minWidth === 'number' ? minWidth : parseInt(minWidth) || 50}
          minHeight={typeof minHeight === 'number' ? minHeight : parseInt(minHeight) || 20}
          onResize={updateBoxPosition}
          onResizeEnd={updateBoxPosition}
        />

        </div>
      )}

      {/* Video Content */}
      <div style={screenLook(props)}>
        {videoOf(videoSrc) ? <Player {...props} src={videoSrc} look={{ objectFit: props.objectFit }} still={!hideEditorUI} /> : (
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16,
            background: '#f5f5f5', color: '#595959', fontSize: 14, lineHeight: 1.4, textAlign: 'center'
          }}>
            <PlayCircleOutlined style={{ fontSize: 40 }} />
            {videoSrc && 'This link doesn’t play here. Use a YouTube or Vimeo link, or a video file.'}
          </div>
        )}
      </div>

      {/* Media Library Modal */}
      <MediaLibrary
        visible={showMediaLibrary}
        onClose={() => setShowMediaLibrary(false)}
        onSelect={handleMediaSelect}
        type="videos" // Only show videos for Video component
        title="Select Video"
      />
      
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


// Craft configuration
Video.craft = {
  displayName: "Video",
  props: NEW_VIDEO,
  rules: {
    canDrag: () => true,
    canDrop: () => true,
    canMoveIn: () => false,
    canMoveOut: () => true,
  },
  custom: {
    styleMenu: {
      supportedProps: [
        // Video Properties
        'videoSrc',
        'videoType',
        'autoplay',
        'controls',
        'loop',
        'muted',
        'preload',
        'poster',
        'objectFit',
        
        // Layout & Position
        'width',
        'height',
        'minWidth',
        'maxWidth',
        'minHeight',
        'maxHeight',
        'display',
        'position',
        'top',
        'right',
        'bottom',
        'left',
        'zIndex',
        
        // Spacing
        'margin',
        'padding',
        
        // Border
        'borderWidth',
        'borderStyle',
        'borderColor',
        'borderRadius',
        
        // Background
        'backgroundColor',
        
        // Effects
        'boxShadow',
        'opacity',
        
        // HTML Attributes
        'className',
        'id',
        'title',
      ]
    }
  }
};