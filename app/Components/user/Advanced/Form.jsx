'use client';

import { Children, useState } from 'react';
import dynamic from 'next/dynamic';
import { Element, useEditor, useNode } from '@craftjs/core';
import { areaName } from '@/lib/formFields';
import ContextMenu from '../../utils/context/ContextMenu';
import { usePages } from '../../utils/context/PagesContext';
import useEditorDisplay from '../../utils/context/useEditorDisplay';
import { useContextMenu } from '../../utils/hooks/useContextMenu';
import { FormInput } from '../Input';
import PortalControls from '../support/PortalControls';
import { filledIn } from '@/lib/blockStyle';
import { NEW_FORM, QUESTIONS_BOX } from '../form/boxStyle';
import { useLivePage } from '../form/FormContext';
import FormView from '../form/FormView';
import useBlockFrame from '../form/useBlockFrame';

// Only owners open the settings, so visitors never download them.
const FormSettings = dynamic(() => import('../form/FormSettings'), { ssr: false });

// The form block: a FormView with the editor's handles and settings.
export const Form = (given) => {
  const props = filledIn(NEW_FORM, given);
  const { id, selected, hovered, linkedNodes, actions: { setProp } } = useNode((node) => ({
    selected: node.events.selected, hovered: node.events.hovered, linkedNodes: node.data.linkedNodes
  }));
  const { actions: editorActions, query } = useEditor();
  const { hideEditorUI, isEditingEnabled } = useEditorDisplay();
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
  const picked = selected && !hideEditorUI;
  const { frameRef, dragRef, box, measure } = useBlockFrame(picked);
  const livePage = useLivePage();
  const site = usePages();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const outline = hideEditorUI ? undefined : selected ? '2px solid #1890ff' : hovered ? '2px solid #40a9ff' : undefined;

  return (
    <>
      <FormView
        id={id} given={given} site={site} live={hideEditorUI} livePage={livePage} blocks={() => query.getSerializedNodes()}
        frame={{ ref: frameRef, outline, onContextMenu: hideEditorUI ? undefined : handleContextMenu }}
      >
        <Element canvas is={FormInputDropArea} id={areaName(linkedNodes, id)}>
          {isEditingEnabled && STARTERS.map((field) => <FormInput key={field.inputType} {...field} />)}
        </Element>
      </FormView>

      {picked && (
        <PortalControls
          nodeId={id} boxPosition={box} updateBoxPosition={measure} dragRef={dragRef} targetRef={frameRef}
          onEditClick={() => setSettingsOpen(true)} editorActions={editorActions} craftQuery={query}
          minWidth={200} minHeight={100} onResize={measure} onResizeEnd={measure}
        />
      )}
      {!hideEditorUI && <ContextMenu visible={contextMenu.visible} position={{ x: contextMenu.x, y: contextMenu.y }} onClose={closeContextMenu} targetNodeId={id} />}
      {settingsOpen && <FormSettings formId={id} settings={props} setProp={setProp} onClose={() => setSettingsOpen(false)} />}
    </>
  );
};

// What a new form asks before its owner changes it.
const STARTERS = [
  { inputType: 'text', labelText: 'Your name', required: true, placeholder: '' },
  { inputType: 'email', labelText: 'Email', required: true, placeholder: '' },
  { inputType: 'textarea', labelText: 'Message', required: true, placeholder: '' }
];

// Where a form's questions sit.
export const FormInputDropArea = ({ children }) => {
  const { connectors: { connect } } = useNode();
  const { hideEditorUI } = useEditorDisplay();
  const empty = !Children.count(children);
  return (
    <div ref={connect} style={{ ...QUESTIONS_BOX, minHeight: hideEditorUI ? undefined : 60 }}>
      {empty && !hideEditorUI && <p className="site-form-empty">Drag an Input here to ask a question</p>}
      {children}
    </div>
  );
};

const onlyInputs = (incoming) => [incoming].flat().every((node) => node?.data?.type === FormInput || node?.data?.name === 'FormInput');

Form.craft = {
  displayName: 'Form',
  props: NEW_FORM,
  rules: { canDrag: () => true, canDrop: () => true, canMoveIn: onlyInputs, canMoveOut: () => true }
};

FormInputDropArea.craft = {
  displayName: 'InputDropArea',
  props: {},
  rules: { canDrag: () => false, canDrop: () => true, canMoveIn: onlyInputs, canMoveOut: () => true }
};
