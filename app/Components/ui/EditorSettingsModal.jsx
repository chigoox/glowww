'use client';

import React, { useState, useEffect } from 'react';
import { 
  Modal, 
  Tabs, 
  Card, 
  Switch, 
  Slider, 
  Select, 
  Radio, 
  ColorPicker, 
  InputNumber,
  Space,
  Typography,
  Divider,
  Button,
  Row,
  Col,
  Alert,
  Form,
  Spin
} from 'antd';
import {
  SettingOutlined,
  AimOutlined,
  EyeOutlined,
  ThunderboltOutlined,
  BorderOutlined,
  HistoryOutlined,
  ReloadOutlined,
  ExclamationCircleOutlined,
  BulbOutlined,
} from '@ant-design/icons';
import { useEditorSettings } from '../utils/context/EditorSettingsContext';
import AppearanceSettings from './AppearanceSettings';
import { snapGridSystem } from '../utils/grid/SnapGridSystem';

const { Text, Title } = Typography;
const { TabPane } = Tabs;

/**
 * EditorSettingsModal - Photoshop-style settings/preferences modal
 * Centralized configuration for all editor behavior and appearance
 * Now with live integration to SnapGridSystem
 */
const EditorSettingsModal = ({ visible, onClose }) => {
  const { settings, updateSetting, resetSettings, loading, isAuthenticated } = useEditorSettings();
  const [activeTab, setActiveTab] = useState('grid');

  // Sync settings with SnapGridSystem - bidirectional sync
  useEffect(() => {
    if (visible) {
      // Get current snap grid settings to ensure we're in sync
      const currentSnapSettings = snapGridSystem.getSettings();
      
      // Update editor settings to match current snap grid state (prevent override)
      const syncedSettings = {
        'visual.showGrid': currentSnapSettings.gridEnabled,
        'visual.gridOpacity': currentSnapSettings.gridOpacity,
        'snap.enabled': currentSnapSettings.snapEnabled,
        'snap.tolerance': currentSnapSettings.snapThreshold,
        'grid.size': currentSnapSettings.gridSize,
        'visual.showGuides': currentSnapSettings.verticalGuidesEnabled
      };
      
      // Apply synced settings to editor context
      Object.entries(syncedSettings).forEach(([path, value]) => {
        if (settings[path.split('.')[0]]?.[path.split('.')[1]] !== value) {
          updateSetting(path, value);
        }
      });
    }
  }, [visible]);

  // Listen for SnapGrid changes and sync back to editor settings
  useEffect(() => {
    const handleSnapGridUpdate = (event) => {
      const { type } = event.detail;
      
      if (visible && (type.includes('settings') || type.includes('grid') || type.includes('snap'))) {
        const currentSnapSettings = snapGridSystem.getSettings();
        
        // Update editor settings to match snap grid changes
        updateSetting('visual.showGrid', currentSnapSettings.gridEnabled);
        updateSetting('visual.gridOpacity', currentSnapSettings.gridOpacity);
        updateSetting('snap.enabled', currentSnapSettings.snapEnabled);
        updateSetting('snap.tolerance', currentSnapSettings.snapThreshold);
        updateSetting('grid.size', currentSnapSettings.gridSize);
        updateSetting('visual.showGuides', currentSnapSettings.verticalGuidesEnabled);
      }
    };

    if (visible) {
      window.addEventListener('snapGridUpdate', handleSnapGridUpdate);
      return () => window.removeEventListener('snapGridUpdate', handleSnapGridUpdate);
    }
  }, [visible, updateSetting]);

  const handleReset = () => {
    Modal.confirm({
      title: 'Reset all settings?',
      icon: <ExclamationCircleOutlined />,
      content: 'Every editor setting goes back to how it started. You can’t undo this.',
      okText: 'Reset all settings',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: () => {
        resetSettings();
      }
    });
  };

  // Positioning Settings Tab
  const PositioningTab = () => (
    <div style={{ padding: '16px 0' }}>
      <Card 
        title={
          <Space>
            <AimOutlined />
            <span>Drop Position Behavior</span>
          </Space>
        }
        size="small"
        style={{ marginBottom: 16 }}
      >
        <Row gutter={[16, 16]}>
          <Col span={24}>
            <Form.Item label="Component Position on Drop">
              <Radio.Group
                value={settings.dropPosition.mode}
                onChange={(e) => updateSetting('dropPosition.mode', e.target.value)}
                style={{ width: '100%' }}
              >
                <Space>
                  <Radio 
                    value="center" 
                    title="Components are centered at your mouse cursor position (Figma-style)"
                  >
                    Center on Mouse
                  </Radio>
                  <Radio 
                    value="topLeft"
                    title="Component's top-left corner is positioned at your mouse cursor"
                  >
                    Top-Left at Mouse
                  </Radio>
                </Space>
              </Radio.Group>
            </Form.Item>
          </Col>
          
          <Col span={24}>
            <Divider style={{ margin: '12px 0' }} />
            <Form.Item>
              <Space>
                <Switch
                  checked={settings.dropPosition.snapToGrid}
                  onChange={(checked) => updateSetting('dropPosition.snapToGrid', checked)}
                />
                <span>Snap dropped components to grid</span>
              </Space>
            </Form.Item>
          </Col>
        </Row>
      </Card>
    </div>
  );

  // Visual Settings Tab
  const VisualTab = () => (
    <div style={{ padding: '16px 0' }}>
      <Card 
        title={
          <Space>
            <EyeOutlined />
            <span>Visual Guides & Feedback</span>
          </Space>
        }
        size="small"
        style={{ marginBottom: 16 }}
      >
        <Row gutter={[16, 16]}>
          <Col span={12}>
            <Form.Item label="Show Guides">
              <Switch
                checked={settings.visual.showGuides}
                onChange={(checked) => {
                  updateSetting('visual.showGuides', checked);
                  // Apply to grid system
                  snapGridSystem.updateSettings({ verticalGuidesEnabled: checked });
                }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Show Grid">
              <Switch
                checked={settings.visual.showGrid}
                onChange={(checked) => {
                  updateSetting('visual.showGrid', checked);
                  // Apply to grid system - both enable and visibility
                  snapGridSystem.setGridEnabled(checked);
                  snapGridSystem.setGridVisible(checked);
                }}
              />
            </Form.Item>
          </Col>
          
          <Col span={12}>
            <Form.Item label="Grid Opacity">
              <Slider
                min={0}
                max={1}
                step={0.1}
                value={settings.visual.gridOpacity}
                onChange={(value) => {
                  updateSetting('visual.gridOpacity', value);
                  // Apply to grid system
                  snapGridSystem.updateSettings({ gridOpacity: value });
                }}
                tooltip={{ formatter: (value) => `${Math.round(value * 100)}%` }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Grid Size">
              <Slider
                min={8}
                max={32}
                step={8}
                value={settings.grid.size}
                onChange={(value) => {
                  updateSetting('grid.size', value);
                  // Apply to grid system
                  snapGridSystem.updateSettings({ gridSize: value });
                }}
                marks={{
                  8: '8px',
                  16: '16px',
                  24: '24px',
                  32: '32px'
                }}
                tooltip={{ formatter: (value) => `${value}px` }}
              />
            </Form.Item>
          </Col>
          
          <Col span={8}>
            <Form.Item label="Grid Color">
              <ColorPicker
                value={settings.grid.color}
                onChange={(color) => {
                  const colorString = color.toHexString();
                  updateSetting('grid.color', colorString);
                  // Apply to grid system
                  snapGridSystem.updateSettings({ gridColor: colorString });
                }}
                showText
                size="small"
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item label="Guide Color">
              <ColorPicker
                value={settings.visual.guideColor}
                onChange={(color) => {
                  const colorString = color.toHexString();
                  updateSetting('visual.guideColor', colorString);
                  // Apply to grid system
                  snapGridSystem.updateSettings({ guideColor: colorString });
                }}
                showText
                size="small"
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item label="Distance Color">
              <ColorPicker
                value={settings.visual.distanceColor || '#ff6600'}
                onChange={(color) => {
                  const colorString = color.toHexString();
                  updateSetting('visual.distanceColor', colorString);
                  // Apply to grid system
                  snapGridSystem.updateSettings({ distanceColor: colorString });
                }}
                showText
                size="small"
              />
            </Form.Item>
          </Col>
          
          <Col span={24}>
            <Form.Item label="Selection Color">
              <ColorPicker
                value={settings.visual.selectionColor}
                onChange={(color) => {
                  const colorString = color.toHexString();
                  updateSetting('visual.selectionColor', colorString);
                  // Apply selection color to document root for CSS variables
                  document.documentElement.style.setProperty('--selection-color', colorString);
                }}
                showText
                style={{ width: '50%' }}
              />
            </Form.Item>
          </Col>
        </Row>
      </Card>
    </div>
  );

  // Snap Settings Tab
  const SnapTab = () => (
    <div style={{ padding: '16px 0' }}>
      <Card 
        title={
          <Space>
            <BorderOutlined />
            <span>Snap & Alignment</span>
          </Space>
        }
        size="small"
        style={{ marginBottom: 16 }}
      >
        <Row gutter={[16, 16]}>
          <Col span={12}>
            <Form.Item label="Enable Snapping">
              <Switch
                checked={settings.snap.enabled}
                onChange={(checked) => {
                  updateSetting('snap.enabled', checked);
                  // Apply to grid system
                  snapGridSystem.setSnapEnabled(checked);
                }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Snap Tolerance">
              <InputNumber
                min={1}
                max={20}
                value={settings.snap.tolerance}
                onChange={(value) => {
                  updateSetting('snap.tolerance', value);
                  // Apply to grid system
                  snapGridSystem.updateSettings({ snapThreshold: value });
                }}
                addonAfter="px"
                style={{ width: '100%' }}
              />
            </Form.Item>
          </Col>
          
          <Col span={8}>
            <Form.Item label="Snap to Components">
              <Switch
                checked={settings.snap.snapToComponents}
                onChange={(checked) => {
                  updateSetting('snap.snapToComponents', checked);
                  // Apply to grid system
                  snapGridSystem.updateSettings({ elementSnappingEnabled: checked });
                }}
                disabled={!settings.snap.enabled}
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item label="Snap to Grid">
              <Switch
                checked={settings.snap.snapToGrid}
                onChange={(checked) => {
                  updateSetting('snap.snapToGrid', checked);
                  // Apply to grid system if grid is also enabled
                  if (settings.visual.showGrid) {
                    snapGridSystem.updateSettings({ gridSnapEnabled: checked });
                  }
                }}
                disabled={!settings.snap.enabled}
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item label="Snap to Guides">
              <Switch
                checked={settings.snap.snapToGuides}
                onChange={(checked) => {
                  updateSetting('snap.snapToGuides', checked);
                  // Apply to grid system
                  snapGridSystem.updateSettings({ verticalGuidesEnabled: checked });
                }}
                disabled={!settings.snap.enabled}
              />
            </Form.Item>
          </Col>
        </Row>
      </Card>
    </div>
  );

  // Animation Settings Tab
  const AnimationTab = () => (
    <div style={{ padding: '16px 0' }}>
      <Card 
        title={
          <Space>
            <ThunderboltOutlined />
            <span>Animations & Transitions</span>
          </Space>
        }
        size="small"
        style={{ marginBottom: 16 }}
      >
        <Row gutter={[16, 16]}>
          <Col span={24}>
            <Form.Item label="Enable Animations">
              <Switch
                checked={settings.animation.enabled}
                onChange={(checked) => updateSetting('animation.enabled', checked)}
              />
            </Form.Item>
          </Col>
          
          <Col span={12}>
            <Form.Item label="Animation Duration">
              <Slider
                min={100}
                max={1000}
                step={50}
                value={settings.animation.duration}
                onChange={(value) => updateSetting('animation.duration', value)}
                tooltip={{ formatter: (value) => `${value}ms` }}
                disabled={!settings.animation.enabled}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Easing Function">
              <Select
                value={settings.animation.easing}
                onChange={(value) => updateSetting('animation.easing', value)}
                disabled={!settings.animation.enabled}
                style={{ width: '100%' }}
                options={[
                  { value: 'ease', label: 'Ease' },
                  { value: 'ease-in', label: 'Ease In' },
                  { value: 'ease-out', label: 'Ease Out' },
                  { value: 'ease-in-out', label: 'Ease In Out' },
                  { value: 'linear', label: 'Linear' }
                ]}
              />
            </Form.Item>
          </Col>
        </Row>
      </Card>
    </div>
  );

  // Performance Settings Tab
  const PerformanceTab = () => (
    <div style={{ padding: '16px 0' }}>
      <Card 
        title={
          <Space>
            <HistoryOutlined />
            <span>Performance & History</span>
          </Space>
        }
        size="small"
        style={{ marginBottom: 16 }}
      >
        <Row gutter={[16, 16]}>
          <Col span={12}>
            <Form.Item label="Real-time Updates">
              <Switch
                checked={settings.performance.realTimeUpdates}
                onChange={(checked) => updateSetting('performance.realTimeUpdates', checked)}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Throttle Delay">
              <InputNumber
                min={16}
                max={100}
                value={settings.performance.throttleDelay}
                onChange={(value) => updateSetting('performance.throttleDelay', value)}
                addonAfter="ms"
                style={{ width: '100%' }}
              />
            </Form.Item>
          </Col>
          
          <Col span={24}>
            <Form.Item label="Maximum History Steps">
              <Slider
                min={10}
                max={100}
                value={settings.performance.maxHistorySteps}
                onChange={(value) => updateSetting('performance.maxHistorySteps', value)}
                tooltip={{ formatter: (value) => `${value} steps` }}
              />
            </Form.Item>
          </Col>
        </Row>
      </Card>

      <Alert
        message="Performance Tips"
        description="Reducing real-time updates and history steps can improve performance on slower devices."
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
      />
    </div>
  );

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SettingOutlined />
          <span>Editor Settings</span>
        </div>
      }
      open={visible}
      onCancel={onClose}
      width={800}
      zIndex={99999999}
      getContainer={false}
      mask={true}
      styles={{
        content: {
          borderRadius: 12,
          overflow: 'hidden'
        },
        body: {
          height: '30rem',
          overflowY: 'scroll',
          padding: 0
        },
        mask: {
          zIndex: 99999998
        },
        wrapper: {
          zIndex: 99999999
        }
      }}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Button 
              icon={<ReloadOutlined />}
              onClick={handleReset}
              danger
            >
              Reset all settings
            </Button>
            <Text type="secondary" style={{ marginLeft: 16 }}>
              {isAuthenticated ? 'Saved to your account' : 'Saved on this device'}
            </Text>
          </div>
          <Button type="primary" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {loading ? (
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '30rem' 
        }}>
          <Spin size="large" tip="Loading settings..." />
        </div>
      ) : (
        <>
          {!isAuthenticated && (
            <Alert
              message="Guest Mode"
              description="Settings are saved locally. Sign in to sync across devices."
              type="info"
              showIcon
              style={{ margin: 16, marginBottom: 0 }}
            />
          )}
          <Tabs 
            activeKey={activeTab} 
            onChange={setActiveTab}
            type="card"
            size="small"
            style={{ padding: '16px' }}
          >
            <TabPane 
              tab={
                <Space>
                  <BorderOutlined />
                  <span>Grid & Snap</span>
                </Space>
              } 
              key="grid"
            >
              {/* Combine the three related sections into a single tab */}
              <PositioningTab />
              <VisualTab />
              <SnapTab />
            </TabPane>
            
            <TabPane 
              tab={
                <Space>
                  <ThunderboltOutlined />
                  <span>Animation</span>
                </Space>
              } 
              key="animation"
            >
              <AnimationTab />
            </TabPane>
            
            <TabPane 
              tab={
                <Space>
                  <HistoryOutlined />
                  <span>Performance</span>
                </Space>
              } 
              key="performance"
            >
              <PerformanceTab />
            </TabPane>

            <TabPane 
              tab={
                <Space>
                  <BulbOutlined />
                  <span>Appearance</span>
                </Space>
              } 
              key="appearance"
            >
              <AppearanceSettings />
            </TabPane>
          </Tabs>
        </>
      )}
    </Modal>
  );
};

export default EditorSettingsModal;
