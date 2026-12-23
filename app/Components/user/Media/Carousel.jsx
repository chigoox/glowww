'use client'

import {
  AlignCenterOutlined,
  AlignLeftOutlined,
  AlignRightOutlined,
  DeleteOutlined,
  EditOutlined,
  PictureOutlined,
  PlayCircleOutlined,
  PlusOutlined
} from '@ant-design/icons';
import { useEditor, useNode } from "@craftjs/core";
import {
  Button as AntButton,
  ColorPicker,
  Input,
  Modal,
  Radio,
  Select,
  Slider,
  Switch,
  Tabs
} from 'antd';
import { useEffect, useRef, useState } from "react";
import { createPortal } from 'react-dom';
import MediaLibrary from '../../editor/MediaLibrary';
import SnapPositionHandle from '../../editor/SnapPositionHandle';
import ContextMenu from "../../utils/context/ContextMenu";
import { useMultiSelect } from '../../utils/context/MultiSelectContext';
import { useCraftSnap } from '../../utils/craft/useCraftSnap';
import useEditorDisplay from "../../utils/craft/useEditorDisplay";
import { useContextMenu } from "../../utils/hooks/useContextMenu";
import ResizeHandles from "../support/ResizeHandles";
import PortalControls from '../support/PortalControls';
import { filledIn } from '@/lib/blockStyle';
import SlidesView from './SlidesView';
import { NEW_SLIDES, slidesLook } from './slidesLook';

const { TabPane } = Tabs;


// Caption position options
const CAPTION_POSITIONS = [
  { value: 'top-left', label: 'Top Left' },
  { value: 'top-center', label: 'Top Center' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'center-left', label: 'Center Left' },
  { value: 'center-center', label: 'Center Center' },
  { value: 'center-right', label: 'Center Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'bottom-center', label: 'Bottom Center' },
  { value: 'bottom-right', label: 'Bottom Right' }
];

// Settings Modal
const CarouselSettingsModal = ({ visible, onClose, carousel, onUpdate }) => {
  const [activeTab, setActiveTab] = useState('slides');
  const [mediaLibraryVisible, setMediaLibraryVisible] = useState(false);
  const [editingSlideIndex, setEditingSlideIndex] = useState(null);

  // Add one or more slides from MediaLibrary
  const handleMediaSelect = (item, itemType) => {
    // Support both single and array selection (future-proof)
    const items = Array.isArray(item) ? item : [item];
    const newSlides = [
      ...carousel.slides,
      ...items.map((media) => ({
        ...media,
        type: itemType,
        name: media.name || (itemType === 'image' ? 'Image' : 'Video'),
        caption: '',
        captionPosition: 'bottom-center',
      }))
    ];
    onUpdate({ ...carousel, slides: newSlides });
    setMediaLibraryVisible(false);
  };

  const updateSlide = (index, updates) => {
    const newSlides = carousel.slides.map((slide, i) => 
      i === index ? { ...slide, ...updates } : slide
    );
    onUpdate({ ...carousel, slides: newSlides });
  };

  const removeSlide = (index) => {
    const newSlides = carousel.slides.filter((_, i) => i !== index);
    onUpdate({ ...carousel, slides: newSlides });
  };

  const updateCarouselSetting = (key, value) => {
    onUpdate({ ...carousel, [key]: value });
  };

  return (
    <>
      <Modal
        title="Carousel Settings"
        open={visible}
        onCancel={onClose}
        footer={[
          <AntButton key="close" onClick={onClose}>Close</AntButton>
        ]}
        width={1000}
        style={{ top: 20 }}
      >
        <Tabs activeKey={activeTab} onChange={setActiveTab}>
          {/* Slides Management */}
          <TabPane tab="Slides" key="slides">
            <div style={{ marginBottom: 16 }}>
              <AntButton
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setMediaLibraryVisible(true)}
              >
                Add Slide
              </AntButton>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
              {carousel.slides.map((slide, index) => (
                <div
                  key={index}
                  style={{
                    border: '1px solid #e8e8e8',
                    borderRadius: 8,
                    overflow: 'hidden',
                    position: 'relative'
                  }}
                >
                  <div style={{ height: 120, position: 'relative' }}>
                    {slide.type === 'image' ? (
                      <img
                        src={slide.url}
                        alt={slide.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <div style={{
                        width: '100%',
                        height: '100%',
                        background: '#000',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white'
                      }}>
                        <PlayCircleOutlined style={{ fontSize: 30 }} />
                      </div>
                    )}
                    
                    <div style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      display: 'flex',
                      gap: 4
                    }}>
                      <AntButton
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => setEditingSlideIndex(index)}
                      />
                      <AntButton
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => removeSlide(index)}
                      />
                    </div>
                  </div>
                  
                  <div style={{ padding: 8 }}>
                    <div style={{ fontSize: 12, fontWeight: 500 }}>{slide.name}</div>
                    <Input
                      size="small"
                      placeholder="Caption..."
                      value={slide.caption}
                      onChange={(e) => updateSlide(index, { caption: e.target.value })}
                      style={{ marginTop: 4 }}
                    />
                    <Select
                      size="small"
                      value={slide.captionPosition}
                      onChange={(value) => updateSlide(index, { captionPosition: value })}
                      options={CAPTION_POSITIONS}
                      style={{ width: '100%', marginTop: 4 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </TabPane>

          {/* Carousel Settings */}
          <TabPane tab="Carousel" key="carousel">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              <div>
                <h4>Autoplay Settings</h4>
                <div style={{ marginBottom: 16 }}>
                  <Switch
                    checked={carousel.autoplay}
                    onChange={(checked) => updateCarouselSetting('autoplay', checked)}
                  />
                  <span style={{ marginLeft: 8 }}>Autoplay</span>
                </div>
                
                {carousel.autoplay && (
                  <div style={{ marginBottom: 16 }}>
                    <label>Autoplay Interval (ms)</label>
                    <Slider
                      min={1000}
                      max={10000}
                      step={500}
                      value={carousel.autoplayInterval}
                      onChange={(value) => updateCarouselSetting('autoplayInterval', value)}
                      tooltip={{ formatter: (val) => `${val}ms` }}
                    />
                  </div>
                )}

                <h4>Navigation</h4>
                <div style={{ marginBottom: 16 }}>
                  <Switch
                    checked={carousel.showArrows}
                    onChange={(checked) => updateCarouselSetting('showArrows', checked)}
                  />
                  <span style={{ marginLeft: 8 }}>Show Navigation Arrows</span>
                </div>
                
                <div style={{ marginBottom: 16 }}>
                  <Switch
                    checked={carousel.showDots}
                    onChange={(checked) => updateCarouselSetting('showDots', checked)}
                  />
                  <span style={{ marginLeft: 8 }}>Show Dots Indicator</span>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <Switch
                    checked={carousel.infinite}
                    onChange={(checked) => updateCarouselSetting('infinite', checked)}
                  />
                  <span style={{ marginLeft: 8 }}>Infinite Loop</span>
                </div>
              </div>

              <div>
                <h4>Transitions</h4>
                <div style={{ marginBottom: 16 }}>
                  <label>Transition Effect</label>
                  <Select
                    value={carousel.transition}
                    onChange={(value) => updateCarouselSetting('transition', value)}
                    style={{ width: '100%' }}
                    options={[
                      { value: 'slide', label: 'Slide' },
                      { value: 'fade', label: 'Fade' },
                      { value: 'zoom', label: 'Zoom' },
                      { value: 'flip', label: 'Flip' }
                    ]}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Transition Duration (ms)</label>
                  <Slider
                    min={200}
                    max={2000}
                    step={100}
                    value={carousel.transitionDuration}
                    onChange={(value) => updateCarouselSetting('transitionDuration', value)}
                    tooltip={{ formatter: (val) => `${val}ms` }}
                  />
                </div>

                <h4>Touch/Swipe</h4>
                <div style={{ marginBottom: 16 }}>
                  <Switch
                    checked={carousel.swipeToSlide}
                    onChange={(checked) => updateCarouselSetting('swipeToSlide', checked)}
                  />
                  <span style={{ marginLeft: 8 }}>Enable Swipe</span>
                </div>
              </div>
            </div>
          </TabPane>

          {/* Image Styles */}
          <TabPane tab="Image Styles" key="imageStyles">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              <div>
                <h4>Display Properties</h4>
                <div style={{ marginBottom: 16 }}>
                  <label>Object Fit</label>
                  <Select
                    value={carousel.imageStyles.objectFit}
                    onChange={(value) => updateCarouselSetting('imageStyles', {
                      ...carousel.imageStyles,
                      objectFit: value
                    })}
                    style={{ width: '100%' }}
                    options={[
                      { value: 'cover', label: 'Cover' },
                      { value: 'contain', label: 'Contain' },
                      { value: 'fill', label: 'Fill' },
                      { value: 'scale-down', label: 'Scale Down' },
                      { value: 'none', label: 'None' }
                    ]}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Object Position</label>
                  <Select
                    value={carousel.imageStyles.objectPosition}
                    onChange={(value) => updateCarouselSetting('imageStyles', {
                      ...carousel.imageStyles,
                      objectPosition: value
                    })}
                    style={{ width: '100%' }}
                    options={[
                      { value: 'center', label: 'Center' },
                      { value: 'top', label: 'Top' },
                      { value: 'bottom', label: 'Bottom' },
                      { value: 'left', label: 'Left' },
                      { value: 'right', label: 'Right' },
                      { value: 'top left', label: 'Top Left' },
                      { value: 'top right', label: 'Top Right' },
                      { value: 'bottom left', label: 'Bottom Left' },
                      { value: 'bottom right', label: 'Bottom Right' }
                    ]}
                  />
                </div>
              </div>

              <div>
                <h4>Visual Effects</h4>
                <div style={{ marginBottom: 16 }}>
                  <label>Border Radius</label>
                  <Slider
                    min={0}
                    max={50}
                    value={carousel.imageStyles.borderRadius}
                    onChange={(value) => updateCarouselSetting('imageStyles', {
                      ...carousel.imageStyles,
                      borderRadius: value
                    })}
                    tooltip={{ formatter: (val) => `${val}px` }}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Opacity</label>
                  <Slider
                    min={0}
                    max={1}
                    step={0.1}
                    value={carousel.imageStyles.opacity}
                    onChange={(value) => updateCarouselSetting('imageStyles', {
                      ...carousel.imageStyles,
                      opacity: value
                    })}
                    tooltip={{ formatter: (val) => `${(val * 100).toFixed(0)}%` }}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Filter</label>
                  <Input
                    value={carousel.imageStyles.filter}
                    onChange={(e) => updateCarouselSetting('imageStyles', {
                      ...carousel.imageStyles,
                      filter: e.target.value
                    })}
                    placeholder="e.g. blur(5px), brightness(1.2)"
                  />
                </div>
              </div>
            </div>
          </TabPane>

          {/* Video Styles */}
          <TabPane tab="Video Styles" key="videoStyles">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              <div>
                <h4>Video Settings</h4>
                <div style={{ marginBottom: 16 }}>
                  <Switch
                    checked={carousel.videoStyles.autoplay}
                    onChange={(checked) => updateCarouselSetting('videoStyles', {
                      ...carousel.videoStyles,
                      autoplay: checked
                    })}
                  />
                  <span style={{ marginLeft: 8 }}>Autoplay</span>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <Switch
                    checked={carousel.videoStyles.controls}
                    onChange={(checked) => updateCarouselSetting('videoStyles', {
                      ...carousel.videoStyles,
                      controls: checked
                    })}
                  />
                  <span style={{ marginLeft: 8 }}>Show Controls</span>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <Switch
                    checked={carousel.videoStyles.loop}
                    onChange={(checked) => updateCarouselSetting('videoStyles', {
                      ...carousel.videoStyles,
                      loop: checked
                    })}
                  />
                  <span style={{ marginLeft: 8 }}>Loop</span>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <Switch
                    checked={carousel.videoStyles.muted}
                    onChange={(checked) => updateCarouselSetting('videoStyles', {
                      ...carousel.videoStyles,
                      muted: checked
                    })}
                  />
                  <span style={{ marginLeft: 8 }}>Muted</span>
                </div>
              </div>

              <div>
                <h4>Visual Properties</h4>
                <div style={{ marginBottom: 16 }}>
                  <label>Object Fit</label>
                  <Select
                    value={carousel.videoStyles.objectFit}
                    onChange={(value) => updateCarouselSetting('videoStyles', {
                      ...carousel.videoStyles,
                      objectFit: value
                    })}
                    style={{ width: '100%' }}
                    options={[
                      { value: 'cover', label: 'Cover' },
                      { value: 'contain', label: 'Contain' },
                      { value: 'fill', label: 'Fill' },
                      { value: 'scale-down', label: 'Scale Down' },
                      { value: 'none', label: 'None' }
                    ]}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Border Radius</label>
                  <Slider
                    min={0}
                    max={50}
                    value={carousel.videoStyles.borderRadius}
                    onChange={(value) => updateCarouselSetting('videoStyles', {
                      ...carousel.videoStyles,
                      borderRadius: value
                    })}
                    tooltip={{ formatter: (val) => `${val}px` }}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Opacity</label>
                  <Slider
                    min={0}
                    max={1}
                    step={0.1}
                    value={carousel.videoStyles.opacity}
                    onChange={(value) => updateCarouselSetting('videoStyles', {
                      ...carousel.videoStyles,
                      opacity: value
                    })}
                    tooltip={{ formatter: (val) => `${(val * 100).toFixed(0)}%` }}
                  />
                </div>
              </div>
            </div>
          </TabPane>

          {/* Caption Styles */}
          <TabPane tab="Caption Styles" key="captionStyles">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              <div>
                <h4>Typography</h4>
                <div style={{ marginBottom: 16 }}>
                  <label>Font Family</label>
                  <Select
                    value={carousel.captionStyles.fontFamily}
                    onChange={(value) => updateCarouselSetting('captionStyles', {
                      ...carousel.captionStyles,
                      fontFamily: value
                    })}
                    style={{ width: '100%' }}
                    options={[
                      { value: 'Arial, sans-serif', label: 'Arial' },
                      { value: 'Helvetica, sans-serif', label: 'Helvetica' },
                      { value: 'Times New Roman, serif', label: 'Times New Roman' },
                      { value: 'Georgia, serif', label: 'Georgia' },
                      { value: 'Verdana, sans-serif', label: 'Verdana' },
                      { value: 'Courier New, monospace', label: 'Courier New' }
                    ]}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Font Size</label>
                  <Slider
                    min={10}
                    max={48}
                    value={carousel.captionStyles.fontSize}
                    onChange={(value) => updateCarouselSetting('captionStyles', {
                      ...carousel.captionStyles,
                      fontSize: value
                    })}
                    tooltip={{ formatter: (val) => `${val}px` }}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Font Weight</label>
                  <Select
                    value={carousel.captionStyles.fontWeight}
                    onChange={(value) => updateCarouselSetting('captionStyles', {
                      ...carousel.captionStyles,
                      fontWeight: value
                    })}
                    style={{ width: '100%' }}
                    options={[
                      { value: 'normal', label: 'Normal' },
                      { value: 'bold', label: 'Bold' },
                      { value: '300', label: 'Light' },
                      { value: '500', label: 'Medium' },
                      { value: '600', label: 'Semi Bold' },
                      { value: '700', label: 'Bold' },
                      { value: '800', label: 'Extra Bold' }
                    ]}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Text Align</label>
                  <Radio.Group
                    value={carousel.captionStyles.textAlign}
                    onChange={(e) => updateCarouselSetting('captionStyles', {
                      ...carousel.captionStyles,
                      textAlign: e.target.value
                    })}
                  >
                    <Radio.Button value="left"><AlignLeftOutlined /></Radio.Button>
                    <Radio.Button value="center"><AlignCenterOutlined /></Radio.Button>
                    <Radio.Button value="right"><AlignRightOutlined /></Radio.Button>
                  </Radio.Group>
                </div>
              </div>

              <div>
                <h4>Background & Effects</h4>
                <div style={{ marginBottom: 16 }}>
                  <label>Text Color</label>
                  <ColorPicker
                    value={carousel.captionStyles.color}
                    onChange={(color) => updateCarouselSetting('captionStyles', {
                      ...carousel.captionStyles,
                      color: color.toHexString()
                    })}
                    showText
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Background Color</label>
                  <ColorPicker
                    value={carousel.captionStyles.backgroundColor}
                    onChange={(color) => updateCarouselSetting('captionStyles', {
                      ...carousel.captionStyles,
                      backgroundColor: color.toRgbString()
                    })}
                    showText
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Padding</label>
                  <Input
                    value={carousel.captionStyles.padding}
                    onChange={(e) => updateCarouselSetting('captionStyles', {
                      ...carousel.captionStyles,
                      padding: e.target.value
                    })}
                    placeholder="e.g. 12px 16px"
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Border Radius</label>
                  <Slider
                    min={0}
                    max={25}
                    value={carousel.captionStyles.borderRadius}
                    onChange={(value) => updateCarouselSetting('captionStyles', {
                      ...carousel.captionStyles,
                      borderRadius: value
                    })}
                    tooltip={{ formatter: (val) => `${val}px` }}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label>Box Shadow</label>
                  <Input
                    value={carousel.captionStyles.boxShadow}
                    onChange={(e) => updateCarouselSetting('captionStyles', {
                      ...carousel.captionStyles,
                      boxShadow: e.target.value
                    })}
                    placeholder="e.g. 0 2px 8px rgba(0,0,0,0.3)"
                  />
                </div>
              </div>
            </div>
          </TabPane>
        </Tabs>
      </Modal>

      <MediaLibrary
        visible={mediaLibraryVisible}
        onClose={() => setMediaLibraryVisible(false)}
        onSelect={handleMediaSelect}
        type="both"
        title="Select Images or Videos for Carousel"
      />
    </>
  );
};

// Main Carousel Component
export const Carousel = (given) => {
  const props = filledIn(NEW_SLIDES, given);
  const {
    slides, autoplay, autoplayInterval, showArrows, showDots, infinite, transition, transitionDuration, swipeToSlide, imageStyles, videoStyles, captionStyles,
    minWidth, minHeight, className, id, title, children
  } = props;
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
  
  // Use shared editor functionality (moved before useEffect that uses query)
  const { actions: editorActions, query } = useEditor();

  // Track parent changes to reset position properties with GridBox-style logic
  const prevParentRef = useRef(parent);

  useEffect(() => {
    // Only process if parent actually changed (not initial mount)
    if (prevParentRef.current !== null && prevParentRef.current !== parent) {
      // Parent has changed - element was moved to a different container
      console.log(`📦 Carousel ${nodeId} moved from parent ${prevParentRef.current} to ${parent} - checking if position reset is needed`);
      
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
            console.log('🎯 Carousel position already set by centered drag system, skipping reset');
            return; // Don't reset if centered positioning was applied
          }
        }
        
        // Reset position properties to default only if no positioning was applied
        setProp(props => {
          // Only reset if position properties were actually set
          if (props.top !== undefined || props.left !== undefined || 
              props.right !== undefined || props.bottom !== undefined) {
            console.log('🔄 Resetting Carousel position properties after container move (no centered positioning detected)');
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
  
  const carouselRef = useRef(null);
  const dragRef = useRef(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [boxPosition, setBoxPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });

  // Context menu functionality
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
  const { hideEditorUI } = useEditorDisplay();

  // Multi-selection hook
  const { isSelected: isMultiSelected, toggleSelection } = useMultiSelect();

  // Snap functionality
  // Snap functionality like GridBox
  const { connectors: { snapConnect, snapDrag } } = useCraftSnap(nodeId);

  // Function to update box position for portal positioning
  const updateBoxPosition = () => {
    if (carouselRef.current) {
      const rect = carouselRef.current.getBoundingClientRect();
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

  useEffect(() => {
    const connectElements = () => {
      if (carouselRef.current) {
        snapConnect(carouselRef.current); // Connect for selection with snap functionality
      }
      if (dragRef.current) {
        drag(dragRef.current); // Connect to standard Craft.js drag
      }
    };

    // Always attempt to connect elements
    connectElements();
    
    // Also reconnect when the component is selected or when nodeId changes
    const timer = setTimeout(connectElements, 100); // Give DOM time to settle

    return () => clearTimeout(timer);
  }, [snapConnect, drag, selected, nodeId]); // Use 'selected' for Carousel as that's how it's defined

  // Update box position when selected or hovered changes
  useEffect(() => {
    if (selected || isHovered) {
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
  }, [selected, isHovered]);

  // Handle resize start
  

  // Safe min dimension parsing (avoid coercing explicit 0 to fallback)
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

  const updateCarousel = (updates) => {
    setProp(props => {
      Object.assign(props, updates);
    });
  };

  const getCurrentCarouselData = () => ({
    slides,
    autoplay,
    autoplayInterval,
    showArrows,
    showDots,
    infinite,
    transition,
    transitionDuration,
    swipeToSlide,
    imageStyles,
    videoStyles,
    captionStyles
  });

  return (
    <>
      <div
  className={`${selected && !hideEditorUI ? 'ring-2 ring-blue-500' : ''} ${isHovered && !hideEditorUI ? 'ring-1 ring-gray-300' : ''} ${isMultiSelected(nodeId) ? 'ring-2 ring-purple-500 multi-selected-element' : ''} ${className}`}
        ref={carouselRef}
        style={{ ...slidesLook(given), ...(selected && !hideEditorUI && { cursor: 'grab' }) }}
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
        {/* Portal controls rendered outside this container to avoid overflow clipping */}
        {isClient && selected && !hideEditorUI && (
   
          <div>
       <PortalControls
            boxPosition={boxPosition}
            nodeId={nodeId}
            isDragging={isDragging}
            setIsDragging={setIsDragging}
            dragRef={dragRef}
            updateBoxPosition={updateBoxPosition}

            onEditClick={() => setModalVisible(true)}
            targetRef={carouselRef}
              editorActions={editorActions}
              craftQuery={query}
              minWidth={safeMinWidth}
              minHeight={safeMinHeight}
              onResize={() => { if(!isResizing) setIsResizing(true); updateBoxPosition(); }}
              onResizeEnd={() => { setIsResizing(false); updateBoxPosition(); }}
          />
           
          </div>
        )}

        {slides.length > 0
          ? <SlidesView given={{ ...props, autoplay: autoplay && hideEditorUI }} still={!hideEditorUI} />
          : (
            <div style={{
              width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              color: '#d9d9d9', fontSize: 14, lineHeight: 1.4, textAlign: 'center', padding: 16
            }}>
              <PictureOutlined style={{ fontSize: 40, marginBottom: 12 }} />
              Choose Edit to add photos or videos
            </div>
          )}

        {children}
      </div>

      {/* Settings Modal */}
      <CarouselSettingsModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        carousel={getCurrentCarouselData()}
        onUpdate={updateCarousel}
      />
      
      {/* Context Menu */}
      {!hideEditorUI && (
        <ContextMenu
          visible={contextMenu.visible}
          position={{ x: contextMenu.x, y: contextMenu.y }}
          onClose={closeContextMenu}
          targetNodeId={nodeId}
        />
      )}
    </>
  );
};



// CraftJS configuration
Carousel.craft = {
  displayName: "Carousel",
  props: NEW_SLIDES,
  rules: {
    canDrag: () => true,
    canDrop: () => true,
    canMoveIn: () => true,
    canMoveOut: () => true,
  },
  custom: {
    styleMenu: {
      supportedProps: [
        // Layout & Position
        "width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight",
        "position", "top", "left", "right", "bottom", "zIndex",
        
        // Spacing
        "margin", "padding",
        
        // Visual
        "borderRadius", "backgroundColor", "border", "boxShadow",
        
        // Carousel Data & Control
        "slides",
        
        // Carousel Settings
        "autoplay", "autoplayInterval", "showArrows", "showDots", 
        "infinite", "transition", "transitionDuration", "swipeToSlide",
        
        // Style Objects (nested properties)
        "imageStyles", "videoStyles", "captionStyles",
        
        // HTML Attributes
        "className", "id", "title"
      ]
    }
  }
};