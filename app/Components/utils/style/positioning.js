'use client';
/**
 * Guards for a block being dragged by its position handle, or just dropped by it.
 * The size and position helpers live in lib/units.js.
 */

export { normalizeUnit, positionalStyles, sizeStyles } from '@/lib/units';

export function isPosDragActive(){
  if (typeof window === 'undefined') return false;
  return !!window.__GLOW_POS_DRAGGING;
}

export function isRecentPosCommit(nodeId){
  if (typeof window === 'undefined') return false;
  if (!window.__GLOW_POS_RECENT) return false;
  return !!window.__GLOW_POS_RECENT[nodeId];
}

/** Guard to skip container-move resets while POS drag or recent commit cool-down. */
export function shouldSkipPositionReset(nodeId){
  return isPosDragActive() || isRecentPosCommit(nodeId);
}
