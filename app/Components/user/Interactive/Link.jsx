'use client'

import React, { useRef, useEffect, useState, useMemo, useCallback } from "react";
import { useNode, useEditor } from "@craftjs/core";
import { createPortal } from 'react-dom';
import ContextMenu from "../../utils/context/ContextMenu";
import { useContextMenu } from "../../utils/hooks/useContextMenu";
import { siteLink } from '@/lib/siteMenu';
import { usePages } from "../../utils/context/PagesContext";
import { connectCraftElement } from "../../utils/craft/craftUtils";
import useEditorDisplay from "../../utils/craft/useEditorDisplay";
import { useMultiSelect } from '../../utils/context/MultiSelectContext';
import { useCraftSnap } from '../../utils/craft/useCraftSnap';
import SnapPositionHandle from '../../editor/SnapPositionHandle';
import { snapGridSystem } from '../../utils/grid/SnapGridSystem';
import { 
  Input, 
  Select, 
  Switch, 
  Button as AntButton,
  Tabs,
  ColorPicker,
  Slider,
  InputNumber
} from 'antd';
import { EditOutlined } from '@ant-design/icons';
import EditorDialog from '../../editor/EditorDialog';
import LinkField from '../../editor/LinkField';
import PortalControls from "../support/PortalControls";
import TypeHere from '../Text/TypeHere';
import LinkWords from './LinkWords';
import { NEW_LINK, linkAttributes, linkLook, startsAs } from './linkLook';

// Link Settings Modal Component
const LinkSettingsModal = ({ 
  onClose, 
  nodeId,
  currentProps 
}) => {
  const { actions } = useEditor();
  const [activeTab, setActiveTab] = useState('content');

  // Local state for form values
  const [formData, setFormData] = useState(currentProps);
  
  const leaves = /^https?:/i.test(siteLink(formData.href));

  useEffect(() => { setFormData(currentProps); }, [currentProps]);

  const updateProp = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    
    // Update the actual component prop
    actions.setProp(nodeId, (props) => {
      props[key] = value;
    });
  };

  return (
    <EditorDialog title="Link settings" width={560} onClose={onClose}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'content',
              label: 'Content',
              children: (
                <div>
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Link Text
                    </label>
                    <Input
                      value={formData.text}
                      onChange={(e) => updateProp('text', e.target.value)}
                      placeholder="Enter link text"
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <LinkField id="link-goes-to" label="Opens" value={formData.href} onChange={(value) => updateProp('href', value)} />
                  </div>

                  {leaves && (
                    <div style={{ marginBottom: 16 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Switch
                          checked={formData.target === '_blank'}
                          onChange={(checked) => updateProp('target', checked ? '_blank' : '_self')}
                        />
                        Open in new tab
                      </label>
                    </div>
                  )}

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Switch
                        checked={formData.showIcon}
                        onChange={(checked) => updateProp('showIcon', checked)}
                      />
                      Show link icon
                    </label>
                  </div>

                  {formData.showIcon && (
                    <div style={{ marginBottom: 16 }}>
                      <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                        Icon Position
                      </label>
                      <Select
                        style={{ width: '100%' }}
                        value={formData.iconPosition}
                        onChange={(value) => updateProp('iconPosition', value)}
                      >
                        <Select.Option value="before">Before text</Select.Option>
                        <Select.Option value="after">After text</Select.Option>
                      </Select>
                    </div>
                  )}
                </div>
              )
            },
            {
              key: 'styling',
              label: '🎨 Styling',
              children: (
                <div>
                  {/* Typography */}
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Font Family
                    </label>
                    <Select
                      style={{ width: '100%' }}
                      value={formData.fontFamily}
                      onChange={(value) => updateProp('fontFamily', value)}
                    >
                      <Select.Option value="Arial">Arial</Select.Option>
                      <Select.Option value="Helvetica">Helvetica</Select.Option>
                      <Select.Option value="Times New Roman">Times New Roman</Select.Option>
                      <Select.Option value="Georgia">Georgia</Select.Option>
                      <Select.Option value="Verdana">Verdana</Select.Option>
                      <Select.Option value="Courier New">Courier New</Select.Option>
                    </Select>
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Font Size
                    </label>
                    <InputNumber
                      style={{ width: '100%' }}
                      value={formData.fontSize}
                      onChange={(value) => updateProp('fontSize', value)}
                      min={8}
                      max={72}
                      addonAfter="px"
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Font Weight
                    </label>
                    <Select
                      style={{ width: '100%' }}
                      value={formData.fontWeight}
                      onChange={(value) => updateProp('fontWeight', value)}
                    >
                      <Select.Option value="100">Thin</Select.Option>
                      <Select.Option value="300">Light</Select.Option>
                      <Select.Option value="400">Normal</Select.Option>
                      <Select.Option value="500">Medium</Select.Option>
                      <Select.Option value="600">Semi-bold</Select.Option>
                      <Select.Option value="700">Bold</Select.Option>
                      <Select.Option value="900">Black</Select.Option>
                    </Select>
                  </div>

                  {/* Colors */}
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Text Color
                    </label>
                    <ColorPicker
                      value={formData.color}
                      onChange={(color) => updateProp('color', color.toHexString())}
                      showText
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Hover Color
                    </label>
                    <ColorPicker
                      value={formData.colorHover}
                      onChange={(color) => updateProp('colorHover', color.toHexString())}
                      showText
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Background Color
                    </label>
                    <ColorPicker
                      value={formData.backgroundColor}
                      onChange={(color) => updateProp('backgroundColor', color.toHexString())}
                      showText
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Hover Background
                    </label>
                    <ColorPicker
                      value={formData.backgroundHover}
                      onChange={(color) => updateProp('backgroundHover', color.toHexString())}
                      showText
                    />
                  </div>

                  {/* Text Decoration */}
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Text Decoration
                    </label>
                    <Select
                      style={{ width: '100%' }}
                      value={formData.textDecoration}
                      onChange={(value) => updateProp('textDecoration', value)}
                    >
                      <Select.Option value="none">None</Select.Option>
                      <Select.Option value="underline">Underline</Select.Option>
                      <Select.Option value="overline">Overline</Select.Option>
                      <Select.Option value="line-through">Strike-through</Select.Option>
                    </Select>
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Underline Style
                    </label>
                    <Select
                      style={{ width: '100%' }}
                      value={formData.underlineStyle}
                      onChange={(value) => updateProp('underlineStyle', value)}
                    >
                      <Select.Option value="solid">Solid</Select.Option>
                      <Select.Option value="dotted">Dotted</Select.Option>
                      <Select.Option value="dashed">Dashed</Select.Option>
                      <Select.Option value="wavy">Wavy</Select.Option>
                    </Select>
                  </div>
                </div>
              )
            },
            {
              key: 'effects',
              label: '✨ Effects',
              children: (
                <div>
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Border Radius
                    </label>
                    <InputNumber
                      style={{ width: '100%' }}
                      value={formData.borderRadius}
                      onChange={(value) => updateProp('borderRadius', value)}
                      min={0}
                      max={50}
                      addonAfter="px"
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Padding
                    </label>
                    <Input
                      value={formData.padding}
                      onChange={(e) => updateProp('padding', e.target.value)}
                      placeholder="8px 12px"
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Box Shadow
                    </label>
                    <Input
                      value={formData.boxShadow}
                      onChange={(e) => updateProp('boxShadow', e.target.value)}
                      placeholder="0 2px 4px rgba(0,0,0,0.1)"
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Transition Duration
                    </label>
                    <Input
                      value={formData.transition}
                      onChange={(e) => updateProp('transition', e.target.value)}
                      placeholder="all 0.3s ease"
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Opacity: {formData.opacity}
                    </label>
                    <Slider
                      min={0}
                      max={1}
                      step={0.1}
                      value={formData.opacity}
                      onChange={(value) => updateProp('opacity', value)}
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
                      Transform
                    </label>
                    <Input
                      value={formData.transform}
                      onChange={(e) => updateProp('transform', e.target.value)}
                      placeholder="scale(1.05) rotate(5deg)"
                    />
                  </div>
                </div>
              )
            }
          ]}
        />
    </EditorDialog>
  );
};



export const Link = (given) => {
  const props = startsAs(given);
  const { text, minWidth, minHeight, className } = props;
  /*
   * 🎯 MULTI-SELECTION FEATURES:
   * - Ctrl+Click: Add/remove from multi-selection
   * - Visual indicators: Blue outline for Craft.js selection, Purple outline for multi-selection
   * - Portal controls: Show for both selected and multi-selected items
   * - Context menu: Enhanced for multi-selected items
   * - Snap system: Full integration with professional resize and position snapping
   */
  const { 
    id: nodeId, 
    connectors: { connect, drag }, 
    actions: { setProp }, 
    selected,
    parent
  } = useNode((node) => ({
    id: node.id,
    selected: node.events.selected,
    parent: node.data.parent,
  }));
  
  const { actions: editorActions, query } = useEditor();
  
  // Use our shared editor display hook (must be called early)
  const { hideEditorUI, isPreviewMode } = useEditorDisplay();
  
  // Multi-selection hook
  const { isSelected: isPicked, addToSelection, removeFromSelection } = useMultiSelect();
  const isMultiSelected = isPicked(nodeId);

  // Use snap functionality
  const { connectors: { connect: snapConnect, drag: snapDrag } } = useCraftSnap(nodeId);
  
  const linkRef = useRef(null);
  const dragRef = useRef(null);
  const [isClient, setIsClient] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [linkPosition, setLinkPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  // Track previous parent to detect container changes
  const prevParentRef = useRef(parent);

  // Context menu functionality
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();

  // Function to update link position for portal positioning
  const updateLinkPosition = useCallback(() => {
    if (linkRef.current) {
      const rect = linkRef.current.getBoundingClientRect();
      setLinkPosition({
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
      if (linkRef.current) {
        // Connect for selection only (with snap)
        snapConnect(linkRef.current);
      }
      if (dragRef.current) {
        // Attach Craft.js drag to MOVE handle
        drag(dragRef.current);
      }
    };

    connectElements();
    const timer = setTimeout(connectElements, 100);
    return () => clearTimeout(timer);
  }, [snapConnect, drag, selected, nodeId]);

  // Detect parent changes and reset position properties (deferred to play well with correction hook)
  useEffect(() => {
    if (prevParentRef.current !== null && prevParentRef.current !== parent) {
      setTimeout(() => {
        try {
          const currentNode = query.node(nodeId);
          if (currentNode) {
            const currentProps = currentNode.get().data.props;
            const hasPositioning = currentProps.position === 'absolute' &&
              (currentProps.left !== undefined || currentProps.top !== undefined);
            if (hasPositioning) return; // Don't reset if already positioned
          }
        } catch (e) {}

        editorActions.history.throttle(500).setProp(nodeId, (props) => {
          if (
            props.top !== undefined || props.left !== undefined ||
            props.right !== undefined || props.bottom !== undefined
          ) {
            props.top = undefined;
            props.left = undefined;
            props.right = undefined;
            props.bottom = undefined;
            props.position = 'relative';
          }
        });
      }, 700);
    }
    prevParentRef.current = parent;
  }, [parent, nodeId, query, editorActions]);

  // Update link position - only track when hovered or multi-selected
  useEffect(() => {
    // Ensure hideEditorUI is defined before proceeding
    if (hideEditorUI === undefined) return;
    
    if (!hideEditorUI && (isHovered || selected || isMultiSelected)) {
      // Defer position update to avoid render cycle issues
      const timer = setTimeout(() => updateLinkPosition(), 0);
      
      // Update position on scroll and resize
      const handleScroll = () => updateLinkPosition();
      const handleResize = () => updateLinkPosition();
      
      window.addEventListener('scroll', handleScroll);
      window.addEventListener('resize', handleResize);
      
      return () => {
        clearTimeout(timer);
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener('resize', handleResize);
      };
    }
  }, [hideEditorUI, isHovered, selected, isMultiSelected, updateLinkPosition]);

  // Handle resize start
  const handleResizeStart = (e, direction) => {
    e.stopPropagation();
    e.preventDefault();
    
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = linkRef.current.getBoundingClientRect();
    const startWidth = rect.width;
    const startHeight = rect.height;
    
    setIsResizing(true);

    // Register all elements for snapping during resize
    const nodes = query.getNodes();
    Object.entries(nodes).forEach(([id, node]) => {
      if (id !== nodeId && node.dom) {
        const elementRect = node.dom.getBoundingClientRect();
        const editorRoot = document.querySelector('[data-editor="true"]');
        if (editorRoot) {
          const editorRect = editorRoot.getBoundingClientRect();
          const computedStyle = window.getComputedStyle(node.dom);
          
          // Get border widths for reference
          const borderLeft = parseFloat(computedStyle.borderLeftWidth) || 0;
          const borderRight = parseFloat(computedStyle.borderRightWidth) || 0;
          const borderTop = parseFloat(computedStyle.borderTopWidth) || 0;
          const borderBottom = parseFloat(computedStyle.borderBottomWidth) || 0;
          
          // For visual alignment, we want to align to the full visual bounds (border box)
          // This includes padding and borders as users expect visual alignment to the actual edge
          const registrationBounds = {
            x: elementRect.left - editorRect.left,
            y: elementRect.top - editorRect.top,
            width: elementRect.width,
            height: elementRect.height,
          };
          
          console.log('📝 Registering element with border box bounds:', {
            id,
            elementRect: {
              left: elementRect.left - editorRect.left,
              top: elementRect.top - editorRect.top,
              width: elementRect.width,
              height: elementRect.height,
              right: (elementRect.left - editorRect.left) + elementRect.width,
              bottom: (elementRect.top - editorRect.top) + elementRect.height
            },
            borders: { borderLeft, borderRight, borderTop, borderBottom }
          });
          
          snapGridSystem.registerElement(id, node.dom, registrationBounds);
        }
      }
    });
    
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

      // Get current position for snap calculations
      const currentRect = linkRef.current.getBoundingClientRect();
      const editorRoot = document.querySelector('[data-editor="true"]');
      if (editorRoot) {
        const editorRect = editorRoot.getBoundingClientRect();
        
        // Calculate the intended bounds based on resize direction
        let intendedBounds = {
          left: currentRect.left - editorRect.left,
          top: currentRect.top - editorRect.top,
          width: newWidth,
          height: newHeight
        };

        // Adjust position for edges that move the element's origin
        if (direction.includes('w')) {
          // Left edge resize - element position changes
          const widthDelta = newWidth - currentRect.width;
          intendedBounds.left = (currentRect.left - editorRect.left) - widthDelta;
        }
        
        if (direction.includes('n')) {
          // Top edge resize - element position changes
          const heightDelta = newHeight - currentRect.height;
          intendedBounds.top = (currentRect.top - editorRect.top) - heightDelta;
        }

        // Calculate all edge positions with the new dimensions
        intendedBounds.right = intendedBounds.left + intendedBounds.width;
        intendedBounds.bottom = intendedBounds.top + intendedBounds.height;
        intendedBounds.centerX = intendedBounds.left + intendedBounds.width / 2;
        intendedBounds.centerY = intendedBounds.top + intendedBounds.height / 2;

        console.log('🔧 Resize bounds:', { 
          direction, 
          currentBounds: {
            left: currentRect.left - editorRect.left,
            top: currentRect.top - editorRect.top,
            width: currentRect.width,
            height: currentRect.height
          },
          intendedBounds,
          newDimensions: { newWidth, newHeight }
        });

        // Use resize-specific snap method
        const snapResult = snapGridSystem.getResizeSnapPosition(
          nodeId,
          direction,
          intendedBounds,
          newWidth,
          newHeight
        );

        if (snapResult.snapped) {
          newWidth = snapResult.bounds.width;
          newHeight = snapResult.bounds.height;
          
          console.log('🔧 Applied snap result:', { 
            snappedWidth: newWidth, 
            snappedHeight: newHeight,
            originalDimensions: { width: newWidth, height: newHeight }
          });
        }
      }
      
      // Update dimensions using Craft.js throttled setProp for smooth history
      editorActions.history.throttle(500).setProp(nodeId, (props) => {
        props.width = Math.round(newWidth);
        props.height = Math.round(newHeight);
      });
    };
    
    const handleMouseUp = () => {
      setIsResizing(false);
      
      // Clear snap indicators and cleanup tracked elements
      snapGridSystem.clearSnapIndicators();
      setTimeout(() => {
        snapGridSystem.cleanupTrackedElements();
      }, 100);
      
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // Handle text editing
  const handleDoubleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsEditing(true);
  };

  const { pages, base } = usePages();
  const attributes = linkAttributes(props, { base, pages });

  // Handle link click. On a live page the browser follows the link by itself.
  const handleClick = (e) => {
    if (hideEditorUI) return;
    e.preventDefault();
    if (!isEditing && (e.ctrlKey || e.metaKey)) {
      e.stopPropagation();
      (isMultiSelected ? removeFromSelection : addToSelection)(nodeId);
    }
  };

  // Shown while editing only.
  const ring = selected ? '#1890ff' : isMultiSelected ? '#722ed1' : null;
  const look = {
    ...linkLook(given),
    ...(isEditing && { cursor: 'text' }),
    ...(ring && !hideEditorUI && { outline: `2px solid ${ring}`, outlineOffset: '2px' })
  };


  return (
    <>
      <a
        className={`site-link ${selected && !hideEditorUI ? 'ring-2 ring-blue-500' : ''} ${isMultiSelected && !hideEditorUI ? 'ring-2 ring-purple-500' : ''} ${className}`}
        ref={linkRef}
        style={look}
        {...attributes}
        onClick={handleClick}
        onDoubleClick={hideEditorUI ? undefined : handleDoubleClick}
        onMouseEnter={() => setTimeout(() => setIsHovered(true), 0)}
        onMouseLeave={() => setTimeout(() => setIsHovered(false), 0)}
        onContextMenu={hideEditorUI ? undefined : handleContextMenu}
        data-craft-id={nodeId}
      >
        <LinkWords look={props} goesTo={attributes.href}>
          {isEditing && (
            <TypeHere
              text={text} onType={(words) => setProp((props) => { props.text = words; }, 1000)} onDone={() => setIsEditing(false)} onBlur={() => setIsEditing(false)}
              style={{ minHeight: '1em', minWidth: '1ch', outline: '2px dashed var(--accent-color)', outlineOffset: 2, whiteSpace: 'pre-wrap' }}
            />
          )}
        </LinkWords>
      </a>

      {/* Link Portal Controls - show only on hover or multi-selection */}
      {(selected || isHovered) && isClient && !hideEditorUI  && (
        <PortalControls
          boxPosition={linkPosition}
          dragRef={dragRef}
          handleResizeStart={handleResizeStart}
          nodeId={nodeId}
          isDragging={isDragging}
          setIsDragging={setIsDragging}
          updateBoxPosition={updateLinkPosition}

          onEditClick={setModalVisible}
          targetRef={linkRef}
          editorActions={editorActions}
              craftQuery={query}
              minWidth={typeof minWidth === 'number' ? minWidth : parseInt(minWidth) || 50}
              minHeight={typeof minHeight === 'number' ? minHeight : parseInt(minHeight) || 20}
              onResize={() => { updateLinkPosition(); }}
              onResizeEnd={() => {  updateLinkPosition(); }}

        />
      )}

      {/* Settings Modal - hidden in preview mode */}
      {!hideEditorUI && modalVisible && (
        <LinkSettingsModal
          onClose={() => setModalVisible(false)}
          nodeId={nodeId}
          currentProps={props}
        />
      )}
      
      {/* Context Menu - hidden in preview mode */}
      {!hideEditorUI && (
        <ContextMenu
          visible={contextMenu.visible}
          position={{ x: contextMenu.x, y: contextMenu.y }}
          onClose={closeContextMenu}
          targetNodeId={nodeId}
          isMultiSelected={isMultiSelected}
        />
      )}
    </>
  );
};

// CraftJS configuration
Link.craft = {
  displayName: "Link",
  props: NEW_LINK,
  rules: {
    canDrag: () => true,
    canDrop: () => true,
    canMoveIn: () => false,
    canMoveOut: () => true,
  },
  custom: {
    styleMenu: {
      supportedProps: [
        // Content & Behavior
        "text", "href", "target", "rel", "download",
        
        // Layout & Dimensions
        "width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight",
        "display", "position", "top", "left", "right", "bottom", "zIndex",
        
        // Spacing
        "margin", "padding",
        
        // Typography
        "fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight",
        "letterSpacing", "textAlign", "textDecoration", "textTransform",
        
        // Colors & States
        "color", "colorHover", "colorVisited", "colorActive",
        
        // Background
        "backgroundColor", "background", "backgroundHover",
        
        // Border
        "border", "borderRadius", "borderWidth", "borderStyle", "borderColor",
        
        // Visual Effects
        "boxShadow", "opacity", "transform", "transition",
        
        // Link Properties
        "underlineStyle", "showIcon", "iconPosition",
        
        // HTML Attributes
        "title", "id", "className", "name", "ariaLabel"
      ],
      categories: {
        content: [
          "text", "href", "target", "rel", "download"
        ],
        layout: [
          "width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight",
          "display", "position", "top", "left", "right", "bottom", "zIndex"
        ],
        spacing: [
          "margin", "padding"
        ],
        typography: [
          "fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight",
          "letterSpacing", "textAlign", "textDecoration", "textTransform"
        ],
        colors: [
          "color", "colorHover", "colorVisited", "colorActive",
          "backgroundColor", "background", "backgroundHover"
        ],
        border: [
          "border", "borderRadius", "borderWidth", "borderStyle", "borderColor"
        ],
        effects: [
          "boxShadow", "opacity", "transform", "transition"
        ],
        linkProps: [
          "underlineStyle", "showIcon", "iconPosition"
        ],
        attributes: [
          "title", "id", "className", "name", "ariaLabel"
        ]
      }
    }
  }
};