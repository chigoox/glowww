'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Element, useEditor, useNode } from '@craftjs/core';
import { labelName } from '@/lib/formFields';
import ContextMenu from '../utils/context/ContextMenu';
import useEditorDisplay from '../utils/context/useEditorDisplay';
import { useContextMenu } from '../utils/hooks/useContextMenu';
import PortalControls from './support/PortalControls';
import { filledIn } from '@/lib/blockStyle';
import { NEW_QUESTION, questionWords } from './form/newQuestion';
import QuestionView from './form/QuestionView';
import useBlockFrame from './form/useBlockFrame';
import { Text } from './Text/Text';

// Only owners open the settings, so visitors never download them.
const FieldSettings = dynamic(() => import('./form/FieldSettings'), { ssr: false });

// The question block: a QuestionView with the editor's handles and settings.
export const FormInput = ({ children, elementId, ...given }) => {
  const props = filledIn(NEW_QUESTION, given);
  const { id, selected, hovered, linkedNodes, actions: { setProp } } = useNode((node) => ({
    selected: node.events.selected, hovered: node.events.hovered, linkedNodes: node.data.linkedNodes
  }));
  const { actions: editorActions, query } = useEditor();
  const { hideEditorUI } = useEditorDisplay();
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
  const picked = selected && !hideEditorUI;
  const { frameRef, dragRef, box, measure } = useBlockFrame(picked);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const outline = hideEditorUI ? undefined : selected ? '2px solid #1890ff' : hovered ? '1px solid #b5b5b5' : undefined;

  return (
    <>
      <QuestionView
        id={id} given={given} live={hideEditorUI} frame={{ ref: frameRef, outline, onContextMenu: hideEditorUI ? undefined : handleContextMenu }}
        label={<Element id={labelName(linkedNodes, id)} is={Text} {...questionWords(props)} />}
      />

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
  props: NEW_QUESTION,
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
