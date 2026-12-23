'use client'

import * as AntdIcons from '@ant-design/icons';
import { useEditor, useNode } from "@craftjs/core";
import {
  Input,
  Typography,
  message
} from 'antd';
import { useCallback, useEffect, useRef, useState } from "react";
import { siteLink } from '@/lib/siteMenu';
import { usePages } from '../../utils/context/PagesContext';
import dynamic from 'next/dynamic';
import ContextMenu from "../../utils/context/ContextMenu";
import { useCraftSnap } from '../../utils/craft/useCraftSnap';
import useEditorDisplay from "../../utils/craft/useEditorDisplay";
import { useContextMenu } from "../../utils/hooks/useContextMenu";
import PortalControls from "../support/PortalControls";
import { buttonStyle, startsAs } from './buttonStyle';
// Corrected relative path to userProps hook
import { useUserProps } from '../../utils/userprops/useUserProps';

// Only owners open the settings, so visitors never download them.
const ButtonSettings = dynamic(() => import('../support/ButtonSettings'), { ssr: false });

const { TextArea } = Input;
const { Title, Text } = Typography;

// Safety wrapper to prevent deserialization errors
const ButtonSafetyWrapper = (props) => {
  try {
    return <ButtonComponent {...props} />;
  } catch (error) {
    console.error('Button render error:', error);
    // Return a minimal fallback button
    return (
      <div style={{ 
        padding: '8px 16px', 
        backgroundColor: '#1890ff', 
        color: '#ffffff', 
        borderRadius: '6px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer'
      }}>
        {props?.text || 'Button'}
      </div>
    );
  }
};

// Main Button Component
const ButtonComponent = ({
  // Content & Text
  text = "Click Me",
  // Optional binding for text
  textBindingPath = '',
  textBindingScope = 'local',
  
  // Visual styling
  buttonType = "primary",
  size = "medium",
  
  // Dimensions
  width,
  height,
  minWidth,
  maxWidth,
  minHeight,
  maxHeight,
  // Position & Layout
  position,
  top,
  right,
  bottom,
  left,
  zIndex,
  display,
  visibility,
  hidden,
  // Spacing
  margin,
  padding,
  gap,
  // Typography
  fontFamily,
  fontSize,
  fontWeight,
  color,
  textAlign,
  textDecoration,
  // Background & Colors
  backgroundColor,
  background,
  backgroundImage,
  // Borders
  border,
  borderRadius,
  borderWidth,
  borderStyle,
  borderColor,
  // Effects
  boxShadow,
  opacity,
  transform,
  filter,
  transition,
  // Flexbox
  flexDirection,
  alignItems,
  justifyContent,
  // Interaction
  disabled = false,
  cursor,
  // Link behavior
  href = "",
  target = "_blank",
  rel = "noopener noreferrer",
  
  // Accessibility
  title = "",
  className = "",
  id = "",
  role = "button",
  ariaLabel = "",
  tabIndex = 0,
  
  // Action system
  actionType = "none",
  targetNodeId = "",
  scrollOffset = 0,
  animationType = "fadeIn", 
  scriptComponentId = "",
  confirmDialog = false,
  confirmMessage = "Are you sure?",

  // Icon system (keeping existing)
  showIcon = false,
  iconName = "HomeOutlined",
  iconPosition = "before",

  // Controls system (keeping existing)
  controls = [],
  
  // Script system (keeping existing)
  customScript = "",
  
  // Navigation system (keeping existing)
  navigationType = "none",
  navigationUrl = "",
  navigationPage = "",
  scrollTarget = "",
  openInNewTab = false,
  
  children,
  ...props
}) => {
  const {
    connectors: { connect, drag },
    selected,
    id: nodeId
  } = useNode((state) => ({
    selected: state.events.selected,
    id: state.id
  }));

  const { enabled, query, actions } = useEditor((state) => ({
    enabled: state.options.enabled
  }));

  const { hideEditorUI } = useEditorDisplay();
  const { snapConnect } = useCraftSnap();
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
  // User props API (hook must be called at top-level)
  const userPropsApi = useUserProps(nodeId);
  const userPropsApiRef = useRef(userPropsApi);
  useEffect(() => { userPropsApiRef.current = userPropsApi; }, [userPropsApi]);
  
  const buttonRef = useRef(null);
  const dragRef = useRef(null);
  const [isClient, setIsClient] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [buttonPosition, setButtonPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
  const [toggleStates, setToggleStates] = useState({});

  // Live read from binding: update button text when bound value changes (including Site Globals)
  useEffect(() => {
    if (!textBindingPath) return;
    try {
      const api = userPropsApiRef.current;
      const scopeNode = textBindingScope === 'global' ? 'ROOT' : nodeId;
      let val = api.getValueAtPath(textBindingPath, scopeNode);
      if ((val === undefined || val === null) && textBindingScope === 'global' && api.getGlobalValue) {
        const gv = api.getGlobalValue(textBindingPath);
        if (gv !== undefined && gv !== null) val = String(gv);
      }
      if (val !== undefined && val !== null && String(val) !== text) {
        const s = String(val);
        // Use craft actions to update prop
        actions.setProp(nodeId, (p) => { p.text = s; });
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textBindingPath, textBindingScope, nodeId, text, userPropsApi?.globalVersion]);

  // Coercion helpers to keep component prop values in the right type
  const smartInfer = (val) => {
    if (val === null || val === undefined) return val;
    if (typeof val !== 'string') return val;
    const s = val.trim();
    if (s === '') return '';
    if (s === 'true') return true;
    if (s === 'false') return false;
    const n = Number(s);
    if (!Number.isNaN(n) && /^-?\d*(\.\d+)?$/.test(s)) return n;
    return val;
  };

  const coerceToMatchType = (current, input) => {
    // If we have an existing type on the prop, match it
    if (typeof current === 'number') {
      if (typeof input === 'number') return input;
      const n = Number(input);
      return Number.isNaN(n) ? current : n;
    }
    if (typeof current === 'boolean') {
      if (typeof input === 'boolean') return input;
      if (typeof input === 'string') return input === 'true';
      return Boolean(input);
    }
    if (typeof current === 'string') {
      return String(input);
    }
    // Fallback: infer basic primitives from string; otherwise pass-through
    return smartInfer(input);
  };

  // Update position function
  const updateButtonPosition = useCallback(() => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setButtonPosition({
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
    if (buttonRef.current && snapConnect) {
      snapConnect(buttonRef.current);
    }
    if (dragRef.current && drag) {
      drag(dragRef.current);
    }
  }, [snapConnect, drag]);

  useEffect(() => {
    if ((isHovered || selected) && isClient) {
      updateButtonPosition();
      const handleScroll = () => updateButtonPosition();
      const handleResize = () => updateButtonPosition();
      
      window.addEventListener('scroll', handleScroll);
      window.addEventListener('resize', handleResize);
      
      return () => {
        window.removeEventListener('scroll', handleScroll);
        window.removeEventListener('resize', handleResize);
      };
    }
  }, [isHovered, selected, updateButtonPosition, isClient]);

  // Which block, or the whole page or site, a control changes
  const resolveScope = (t) => {
    const s = typeof t === 'string' ? t.trim() : '';
    if (!s) return { isGlobal: false, target: nodeId };
    if (s === '__SITE__' || s === '__GLOBAL__' || s.toLowerCase() === 'global') return { isGlobal: true, target: 'ROOT' };
    if (s === '__PAGE__') return { isGlobal: false, target: 'ROOT' };
    return { isGlobal: false, target: s };
  };

  // Execute control
  const executeControl = (control) => {
    if (!actions) return;
    const category = control.targetCategory || 'component';
    const isToggle = !!control.isToggle;
    try {
      if (category === 'component') {
        if (!control.targetComponent || !control.targetProp) return;
        // Read current value to determine desired type
        let currentVal;
        try {
          currentVal = query.node(control.targetComponent).get().data.props[control.targetProp];
        } catch (_) {
          currentVal = undefined;
        }
        if (isToggle) {
          const currentState = toggleStates[control.id] || 0;
          const nextState = control.loop ? (currentState + 1) % control.toggleValues.length : Math.min(currentState + 1, control.toggleValues.length - 1);
          setToggleStates(prev => ({ ...prev, [control.id]: nextState }));
          const raw = control.toggleValues[nextState];
          const value = coerceToMatchType(currentVal, raw);
          actions.setProp(control.targetComponent, (props) => {
            props[control.targetProp] = value;
          });
        } else {
          const raw = control.values?.[0];
          const value = coerceToMatchType(currentVal, raw);
          actions.setProp(control.targetComponent, (props) => {
            props[control.targetProp] = value;
          });
        }
      } else if (category === 'userProps') {
  const desired = control.targetUserNodeId || control.targetComponent; // may be special token
  const { isGlobal: isGlobalTarget, target: targetNode } = resolveScope(desired);
        const path = control.targetUserPropPath;
        if (!targetNode || !path) return;
        const { setPrimitiveSmartAtPath, inferTypeFromString, createGlobalPrimitive } = userPropsApi;
        const coerceToPrimitive = (raw, inferred) => {
          if (inferred === 'number') return typeof raw === 'number' ? raw : Number(raw);
          if (inferred === 'boolean') {
            if (typeof raw === 'boolean') return raw;
            const s = String(raw).trim().toLowerCase();
            return s === 'true' || s === '1';
          }
          return String(raw);
        };
        if (isToggle) {
          const currentState = toggleStates[control.id] || 0;
          const nextState = control.loop ? (currentState + 1) % control.toggleValues.length : Math.min(currentState + 1, control.toggleValues.length - 1);
          setToggleStates(prev => ({ ...prev, [control.id]: nextState }));
          const raw = control.toggleValues[nextState];
          const inferred = inferTypeFromString(String(raw));
          if (isGlobalTarget) {
            try { createGlobalPrimitive(path, inferred, coerceToPrimitive(raw, inferred)); } catch (e) { console.warn('createGlobalPrimitive failed', e); }
          } else {
            setPrimitiveSmartAtPath(path, raw, { explicitType: undefined, respectExistingType: true, inferredType: inferred }, targetNode);
          }
        } else {
          const raw = control.values?.[0];
          const inferred = inferTypeFromString(String(raw ?? ''));
          if (isGlobalTarget) {
            try { createGlobalPrimitive(path, inferred, coerceToPrimitive(raw, inferred)); } catch (e) { console.warn('createGlobalPrimitive failed', e); }
          } else {
            setPrimitiveSmartAtPath(path, raw, { explicitType: undefined, respectExistingType: true, inferredType: inferred }, targetNode);
          }
        }
      }
    } catch (error) {
      console.error('Error executing control:', error);
    }
  };

  // Execute custom script
  const executeCustomScript = () => {
    if (!customScript.trim()) return;
    
    try {
      const func = new Function('element', 'nodeId', 'actions', 'query', customScript);
      func(buttonRef.current, nodeId, actions, query);
    } catch (error) {
      console.error('Error executing custom script:', error);
      if (enabled) {
        message.error('Script execution error: ' + error.message);
      }
    }
  };

  // Where it leads, if anywhere. Then it is a link, which people can open in a new
  // tab and search engines can follow.
  const { pages, base } = usePages();
  const aims = { external: navigationUrl, internal: navigationPage, scroll: scrollTarget && `#${scrollTarget.replace(/^#/, '')}` };
  const goesTo = siteLink(aims[navigationType], { base, pages });

  // Handle button click
  const handleButtonClick = (e) => {
    if (enabled) {
      e.preventDefault();
      return;
    }
    
    // Execute controls
    controls.forEach(control => {
      if (control.trigger === 'click') {
        executeControl(control);
      }
    });
    
    // Execute custom script
    executeCustomScript();
    
    // User prop binding with smart coercion
    try {
      if (props.userPropBindingPath && props.userPropBindingPath.trim()) {
        const { setPrimitiveSmartAtPath, inferTypeFromString, createGlobalPrimitive } = userPropsApi;
        const desired = props.userPropBindingTarget || nodeId;
        const { isGlobal: isGlobalTarget, target: targetNode } = resolveScope(desired);
        const raw = props.userPropBindingValue !== undefined ? props.userPropBindingValue : '';
        const explicitType = props.userPropBindingType || undefined;
        const inferred = inferTypeFromString(String(raw));
        const coerceToPrimitive = (val, inferredType) => {
          if (explicitType === 'number' || inferredType === 'number') return typeof val === 'number' ? val : Number(val);
          if (explicitType === 'boolean' || inferredType === 'boolean') {
            if (typeof val === 'boolean') return val;
            const s = String(val).trim().toLowerCase();
            return s === 'true' || s === '1';
          }
          return String(val);
        };
        if (isGlobalTarget) {
          try { createGlobalPrimitive(props.userPropBindingPath, explicitType || inferred, coerceToPrimitive(raw, inferred)); } catch (e) { console.warn('createGlobalPrimitive failed', e); }
        } else {
          setPrimitiveSmartAtPath(props.userPropBindingPath, raw, {
            explicitType: explicitType || undefined,
            respectExistingType: !explicitType,
            inferredType: inferred
          }, targetNode);
        }
      }
    } catch (err) {
      console.warn('User prop binding failed:', err);
    }
  };

  // Handle button hover
  const handleButtonHover = (isHovering) => {
    if (!enabled) {
      controls.forEach(control => {
        if (control.trigger === 'hover' && isHovering) {
          executeControl(control);
        }
      });
    }
  };

  // Render icon
  const renderIcon = () => {
    if (!showIcon || !iconName) return null;
    
    const IconComponent = AntdIcons[iconName];
    if (!IconComponent) return null;
    
    return <IconComponent style={{ fontSize: 'inherit' }} />;
  };

  const look = {
    ...props.style,
    ...buttonStyle({
      ...props, width, height, minWidth, maxWidth, minHeight, maxHeight, position, top, right, bottom, left, zIndex, display, visibility, hidden,
      margin, padding, gap, fontFamily, fontSize, fontWeight, color, textAlign, textDecoration, backgroundColor, background, backgroundImage,
      border, borderRadius, borderWidth, borderStyle, borderColor, boxShadow, opacity, transform, filter, transition, flexDirection, alignItems, justifyContent
    }),
    cursor: enabled ? 'move' : cursor || 'pointer',
    ...(enabled && selected && { outline: '2px solid #1890ff' })
  };

  // In the editor it holds its own handles and settings, which no link or button may.
  const Block = enabled ? 'div' : goesTo ? 'a' : 'button';
  const leads = Block === 'a' ? { href: goesTo, ...(openInNewTab && { target: '_blank', rel: 'noopener noreferrer' }) } : Block === 'button' ? { type: 'button', disabled: disabled || undefined } : {};

  return (
    <Block
      {...leads}
      id={id || undefined}
      aria-label={ariaLabel || undefined}
      ref={(ref) => {
        buttonRef.current = ref;
        // Guard against undefined connector in read-only/published contexts
        try { connect && typeof connect === 'function' && ref && connect(ref); } catch (e) { /* silent */ }
      }}
      className={className || undefined}
      style={look}
      onClick={handleButtonClick}
      onMouseEnter={() => {
        setIsHovered(true);
        handleButtonHover(true);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        handleButtonHover(false);
      }}
      onContextMenu={hideEditorUI ? undefined : handleContextMenu}
      onDoubleClick={() => enabled && setSettingsVisible(true)}
    >
      {/* Drag handle for editor */}
      {enabled && (
        <div
          ref={dragRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            cursor: 'move',
            zIndex: 10
          }}
        />
      )}
      
      {/* Button content */}
      {iconPosition === 'before' && renderIcon()}
      {text && <span>{text}</span>}
      {iconPosition === 'after' && renderIcon()}
      
      {/* Portal controls for editor */}
      {selected && !hideEditorUI && enabled && isClient && (
        <PortalControls
          boxPosition={buttonPosition}
          dragRef={dragRef}
          nodeId={nodeId}
          updateBoxPosition={updateButtonPosition}
          targetRef={buttonRef}
          onResize={updateButtonPosition}
          onResizeEnd={updateButtonPosition}
          onEditClick={() => setSettingsVisible(true)}
          editorActions={actions}
          craftQuery={query}
          minWidth={50}
          minHeight={20}
        />
      )}
      
      {/* Context menu */}
      {!hideEditorUI && enabled && (
        <ContextMenu
          visible={contextMenu.visible}
          position={{ x: contextMenu.x, y: contextMenu.y }}
          onClose={closeContextMenu}
          targetNodeId={nodeId}
          onEdit={() => setSettingsVisible(true)}
        />
      )}
      
      {/* Settings modal */}
      {enabled && settingsVisible && <ButtonSettings
        onClose={() => setSettingsVisible(false)}
        nodeId={nodeId}
        currentProps={{
          // Content & Text
          text,
          
          // Visual styling
          buttonType,
          size,
          
          // Dimensions
          width,
          height,
          minWidth,
          maxWidth,
          minHeight,
          maxHeight,
          
          // Position & Layout
          position,
          top,
          right,
          bottom,
          left,
          zIndex,
          display,
          visibility,
          hidden,
          
          // Spacing
          margin,
          padding,
          gap,
          
          // Typography
          fontFamily,
          fontSize,
          fontWeight,
          color,
          textAlign,
          textDecoration,
          
          // Background & Colors
          backgroundColor,
          background,
          backgroundImage,
          
          // Borders
          border,
          borderRadius,
          borderWidth,
          borderStyle,
          borderColor,
          
          // Effects
          boxShadow,
          opacity,
          transform,
          filter,
          transition,
          
          // Flexbox
          flexDirection,
          alignItems,
          justifyContent,
          
          // Interaction
          disabled,
          cursor,
          
          // Link behavior
          href,
          target,
          rel,
          
          // Accessibility
          title,
          className,
          id,
          role,
          ariaLabel,
          tabIndex,
          
          // Action system
          actionType,
          targetNodeId,
          scrollOffset,
          animationType,
          scriptComponentId,
          confirmDialog,
          confirmMessage,
          
          // Icon system
          showIcon,
          iconName,
          iconPosition,
          
          // Controls system
          controls,
          
          // Script system
          customScript,
          
          // Navigation system
          navigationType,
          navigationUrl,
          navigationPage,
          scrollTarget,
          openInNewTab,
          
          ...props
        }}
        onPropsChange={(newProps) => {
          Object.entries(newProps).forEach(([key, value]) => {
            actions.setProp(nodeId, (props) => {
              props[key] = value;
            });
          });
        }}
      />}
    </Block>
  );
};

// Export the safety wrapper as Button
export const Button = ButtonSafetyWrapper;

// Attach craft configuration to the wrapper
Button.craft = {
  displayName: "Button",
  props: {
    // Content & Text
    text: "Click Me",
    
    // Visual styling
    buttonType: "primary",
    size: "medium",
    
    ...startsAs,

    // Interaction
    disabled: false,
    
    // Link behavior
    href: "",
    target: "_blank",
    rel: "noopener noreferrer",
    
    // Accessibility
    title: "",
    className: "",
    id: "",
    role: "button",
    ariaLabel: "",
    tabIndex: 0,
    
    // Action system
    actionType: "none",
    targetNodeId: "",
    scrollOffset: 0,
    animationType: "fadeIn",
    scriptComponentId: "",
    confirmDialog: false,
    confirmMessage: "Are you sure?",

    // Icon system
    showIcon: false,
    iconName: "HomeOutlined",
    iconPosition: "before",

    // Controls system
    controls: [],
    
    // Script system
    customScript: "",
    
    // Navigation system
    navigationType: "none",
    navigationUrl: "",
    navigationPage: "",
    scrollTarget: "",
    openInNewTab: false
  },
  rules: {
    canDrag: () => true,
    canDrop: () => true,
    canMoveIn: () => false,
    canMoveOut: () => true
  },
  custom: {
    styleMenu: {
      supportedProps: [
        'text', 'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight',
        'position', 'top', 'left', 'right', 'bottom', 'zIndex', 'margin', 'padding',
        'fontFamily', 'fontSize', 'fontWeight', 'color', 'textAlign', 'textDecoration',
        'backgroundColor', 'background', 'backgroundImage', 'border', 'borderRadius',
        'borderWidth', 'borderStyle', 'borderColor', 'boxShadow', 'opacity', 'transform', 
        'filter', 'transition', 'flexDirection', 'alignItems', 'justifyContent', 'gap',
        'buttonType', 'size', 'disabled', 'href', 'target', 'title', 'className', 'id', 
        'ariaLabel', 'display', 'visibility', 'hidden', 'actionType', 'targetNodeId', 
        'scrollOffset', 'animationType', 'scriptComponentId', 'confirmDialog', 
        'confirmMessage', 'showIcon', 'iconName', 'iconPosition', 'controls', 
        'customScript', 'navigationType', 'navigationUrl', 'navigationPage', 
        'scrollTarget', 'openInNewTab'
      ]
    }
  }
};
