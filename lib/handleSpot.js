const GAP = 8;

// Where a picked block's row of handles goes. `view` is the part of the page on screen.
// Above the block if it fits, else under it, else just inside it. Null when the block is out of view.
export function handleSpot(block, bar, view) {
  const bottom = block.top + block.height;
  if (bottom <= view.top || block.top >= view.bottom) return null;
  const above = block.top - GAP - bar.height;
  const below = bottom + GAP;
  const inside = above < view.top && below + bar.height > view.bottom;
  const top = above >= view.top ? above : inside ? Math.max(block.top, view.top) + GAP : below;
  const wanted = inside ? block.left + GAP : block.left;
  return { top, left: Math.max(view.left, Math.min(wanted, view.right - bar.width)) };
}
