'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Element, useEditor, useNode } from '@craftjs/core';
import { asQuestion } from '@/lib/formEditing';
import { labelName, optionsOf, startingValue, written } from '@/lib/formFields';
import ContextMenu from '../utils/context/ContextMenu';
import useEditorDisplay from '../utils/context/useEditorDisplay';
import { useContextMenu } from '../utils/hooks/useContextMenu';
import PortalControls from './support/PortalControls';
import { filledIn } from './form/boxStyle';
import Field from './form/Field';
import { panelLook } from '@/lib/panelLook';
import { useAnswers } from './form/FormContext';
import useBlockFrame from './form/useBlockFrame';
import { Text } from './Text/Text';
import './form/form.css';

// Only owners open the settings, so visitors never download them.
const FieldSettings = dynamic(() => import('./form/FieldSettings'), { ssr: false });

// Questions answered with several controls, which a <label> cannot point at.
const GROUPS = new Set(['radio', 'multiselect', 'transfer', 'rate']);
const TICKS = new Set(['checkbox', 'switch']);

// One question on a form. The answer belongs to the form around it.
export const FormInput = ({ children, elementId, ...given }) => {
  const props = filledIn(FormInput.craft.props, given);
  const { inputType, required, labelText, showLabel } = props;
  const { id, selected, hovered, linkedNodes, actions: { setProp } } = useNode((node) => ({
    selected: node.events.selected, hovered: node.events.hovered, linkedNodes: node.data.linkedNodes
  }));
  const { actions: editorActions, query } = useEditor();
  const { hideEditorUI } = useEditorDisplay();
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
  const picked = selected && !hideEditorUI;
  const { frameRef, dragRef, box, measure } = useBlockFrame(picked);
  const { values, problems, answer } = useAnswers();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const fieldId = `field-${id}`;
  const labelId = `${fieldId}-label`;
  const hint = written(props.placeholder, 'placeholder');
  const Label = GROUPS.has(inputType) ? 'div' : 'label';
  const outline = hideEditorUI ? undefined : selected ? '2px solid #1890ff' : hovered ? '1px solid #b5b5b5' : undefined;

  return (
    <>
      <div
        ref={frameRef}
        className={`site-question ${props.className}`.trim()}
        style={{
          ...panelLook({
            position: 'relative', width: props.width, height: props.height, display: props.display, flexDirection: props.flexDirection,
            gap: props.gap, padding: props.padding, backgroundColor: props.backgroundColor, borderRadius: props.borderRadius
          }, props, FormInput.craft.props),
          outline,
          '--field-width': props.inputWidth, '--field-height': props.inputHeight, '--field-background': props.inputBackgroundColor,
          '--field-border': props.inputBorderColor, '--field-radius': props.inputBorderRadius, '--field-size': props.inputFontSize,
          '--field-font': props.inputFontFamily, '--field-padding': props.inputPadding,
          '--field-focus': props.focusBorderColor, '--field-focus-ring': props.focusBoxShadow,
          '--field-bad': props.errorBorderColor, '--field-bad-ring': props.errorBoxShadow
        }}
        onContextMenu={hideEditorUI ? undefined : handleContextMenu}
      >
        {showLabel && (
          <Label id={labelId} htmlFor={Label === 'label' ? fieldId : undefined}>
            <Element
              id={labelName(linkedNodes, id)} is={Text} text={asQuestion(labelText, required)}
              fontSize={props.labelFontSize} fontWeight={props.labelFontWeight} color={props.labelColor}
              fontFamily={props.labelFontFamily} marginBottom={props.labelMarginBottom} padding="0" className="input-label"
            />
          </Label>
        )}

        {/* In the editor a click picks the question instead of answering it. */}
        <div inert={!hideEditorUI}>
          <Field
            id={fieldId} type={inputType} value={values[id] ?? startingValue(props)} onChange={(value) => answer(id, value)}
            options={optionsOf(props)} placeholder={hint} beside={TICKS.has(inputType) ? hint || (showLabel ? '' : labelText) : undefined}
            min={props.rangeMin} max={props.rangeMax} step={props.rangeStep}
            required={required} disabled={props.disabled} readOnly={props.readOnly}
            problem={problems[id]} labelledBy={showLabel ? labelId : undefined} name={hint || labelText}
          />
        </div>
      </div>

      {picked && (
        <PortalControls
          nodeId={id} boxPosition={box} updateBoxPosition={measure} dragRef={dragRef} targetRef={frameRef}
          onEditClick={() => setSettingsOpen(true)} editorActions={editorActions} craftQuery={query}
          show={{ move: true, edit: true, pos: false, upm: true, corners: true }}
          minWidth={120} minHeight={40} onResize={measure} onResizeEnd={measure}
        />
      )}
      {!hideEditorUI && <ContextMenu visible={contextMenu.visible} position={{ x: contextMenu.x, y: contextMenu.y }} onClose={closeContextMenu} targetNodeId={id} />}
      {settingsOpen && <FieldSettings fieldId={id} settings={props} setProp={setProp} onClose={() => setSettingsOpen(false)} />}
    </>
  );
};

FormInput.craft = {
  displayName: 'FormInput',
  props: {
    // Input properties
    inputType: "text",
    placeholder: '',
    inputValue: '',
    required: false,
    disabled: false,
    readOnly: false,
    // Custom options for select, radio, etc.
    customOptions: [
      { label: 'Option 1', value: 'option1' },
      { label: 'Option 2', value: 'option2' },
      { label: 'Option 3', value: 'option3' }
    ],
    // Tree data for TreeSelect
    treeData: [
      {
        title: 'Node1',
        value: 'node1',
        children: [
          { title: 'Child Node1', value: 'child1' },
          { title: 'Child Node2', value: 'child2' }
        ]
      },
      { title: 'Node2', value: 'node2' }
    ],
    // Cascader options
    cascaderOptions: [
      {
        value: 'category1',
        label: 'Category 1',
        children: [
          { value: 'subcategory1', label: 'Subcategory 1' },
          { value: 'subcategory2', label: 'Subcategory 2' }
        ]
      },
      { value: 'category2', label: 'Category 2' }
    ],
    // Transfer data
    transferData: [
      { key: 'item1', title: 'Item 1' },
      { key: 'item2', title: 'Item 2' },
      { key: 'item3', title: 'Item 3' }
    ],
    // Range settings
    rangeMin: 0,
    rangeMax: 100,
    rangeStep: 1,
    // Label properties
    labelText: "New question",
    showLabel: true,
    // Layout properties
    width: "100%",
    height: "auto",
    minWidth: 200,
    maxWidth: undefined,
    minHeight: 100,
    maxHeight: undefined,
    position: "relative",
    top: undefined,
    left: undefined,
    right: undefined,
    bottom: undefined,
    zIndex: 1,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    padding: 0,
    margin: "10px 0",
    backgroundColor: "transparent",
    borderRadius: 8,
    // Input styling
    inputWidth: "100%",
    inputHeight: "40px",
    inputBackgroundColor: "#ffffff",
    inputBorderColor: "#d9d9d9",
    inputBorderRadius: "6px",
    inputFontSize: "14px",
    inputFontFamily: "Arial, sans-serif",
    inputPadding: "8px 12px",
    // Label styling
    labelFontSize: "14px",
    labelFontWeight: "500",
    labelColor: "#333333",
    labelFontFamily: "Arial, sans-serif",
    labelMarginBottom: "4px",
    // Focus styling
    focusBorderColor: "#1890ff",
    focusBoxShadow: "0 0 0 2px rgba(24, 144, 255, 0.2)",
    // Error styling
    errorBorderColor: "#ff4d4f",
    errorBoxShadow: "0 0 0 2px rgba(255, 77, 79, 0.2)",
    // Validation
    errorMessage: '',
    className: ""
  },
  rules: {
    canDrag: () => true,
    // A question only makes sense on a form.
    canDrop: (parent) => parent.data.name === 'FormInputDropArea' || parent.data.displayName === 'InputDropArea'
  },
  related: {
    styleMenu: {
      supportedProps: [
        'width', 'height', 'padding', 'backgroundColor', 'borderRadius',
        'inputWidth', 'inputHeight', 'inputBackgroundColor', 'inputBorderColor'
      ]
    }
  }
};
