'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useEditor, useNode } from '@craftjs/core';
import useAnswer from '@/app/Hooks/useAnswer';
import { filledIn } from '@/lib/blockStyle';
import { booxAnswerAt } from '@/lib/booxAddress';
import ContextMenu from '../../utils/context/ContextMenu';
import useEditorDisplay from '../../utils/context/useEditorDisplay';
import { useContextMenu } from '../../utils/hooks/useContextMenu';
import useBlockFrame from '../form/useBlockFrame';
import PortalControls from '../support/PortalControls';
import { NEW_BOOKING } from './bookingLook';
import BookingView from './BookingView';

// Only owners open the settings, so visitors never download them.
const BookingSettings = dynamic(() => import('./BookingSettings'), { ssr: false });

// The booking block: a BookingView with the editor's handles and settings.
export const Booking = (given) => {
  const props = filledIn(NEW_BOOKING, given);
  const { id, selected, hovered, actions: { setProp } } = useNode((node) => ({ selected: node.events.selected, hovered: node.events.hovered }));
  const { actions: editorActions, query } = useEditor();
  const { hideEditorUI } = useEditorDisplay();
  const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu();
  const picked = selected && !hideEditorUI;
  const { frameRef, dragRef, box, measure } = useBlockFrame(picked);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // A visitor's copy of the page arrives with this looked up already.
  const ready = hideEditorUI && given.shown;
  const { answer, error, loading } = useAnswer(ready || !props.business ? null : booxAnswerAt(props.business));
  const shown = ready || answer?.shown;
  const outline = hideEditorUI ? undefined : selected ? '2px solid #1890ff' : hovered ? '2px solid #40a9ff' : undefined;

  if (hideEditorUI && !shown) return null;
  return (
    <>
      <BookingView given={given} shown={shown} live={hideEditorUI} frame={{ ref: frameRef, outline, onContextMenu: hideEditorUI ? undefined : handleContextMenu }}>
        {!shown && (loading
          ? <div className="site-booking-waiting" role="status" aria-label="Getting your services from Boox"><span /><span /><span /></div>
          : <p className="site-booking-empty">{error ? error.message : 'Choose EDIT to connect your Boox booking page. Your services and prices appear here.'}</p>)}
      </BookingView>

      {picked && (
        <PortalControls
          nodeId={id} boxPosition={box} updateBoxPosition={measure} dragRef={dragRef} targetRef={frameRef}
          onEditClick={() => setSettingsOpen(true)} editorActions={editorActions} craftQuery={query}
          minWidth={200} minHeight={48} onResize={measure} onResizeEnd={measure}
        />
      )}
      {!hideEditorUI && <ContextMenu visible={contextMenu.visible} position={{ x: contextMenu.x, y: contextMenu.y }} onClose={closeContextMenu} targetNodeId={id} />}
      {settingsOpen && <BookingSettings settings={props} setProp={setProp} onClose={() => setSettingsOpen(false)} />}
    </>
  );
};

Booking.craft = {
  displayName: 'Booking',
  props: NEW_BOOKING,
  rules: { canDrag: () => true }
};
