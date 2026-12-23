'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNode } from '@craftjs/core';
import { useCraftSnap } from '../../utils/craft/useCraftSnap';

// Makes an element a block that can be picked and moved in the editor, and keeps track
// of where it is for the handles drawn around it. `active` is while those show.
export default function useBlockFrame(active) {
  const { id, connectors: { drag } } = useNode();
  const { connectors: { snapConnect } } = useCraftSnap(id);
  const frameRef = useRef(null);
  const dragRef = useRef(null);
  const [box, setBox] = useState({ top: 0, left: 0, width: 0, height: 0 });

  const measure = useCallback(() => {
    if (!frameRef.current) return;
    const { top, left, width, height } = frameRef.current.getBoundingClientRect();
    setBox((last) => (last.top === top && last.left === left && last.width === width && last.height === height ? last : { top, left, width, height }));
  }, []);

  useEffect(() => {
    if (frameRef.current) snapConnect(frameRef.current);
    if (!active) return;
    measure();
    if (dragRef.current) drag(dragRef.current);
  }, [snapConnect, drag, active, measure]);

  return { frameRef, dragRef, box, measure };
}
