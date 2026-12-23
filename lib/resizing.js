// Changing a block's size by pulling one of its handles. An edge is named by
// compass letters: 'n', 'se' and so on.

const share = (part, whole) => `${parseFloat(((part / whole) * 100).toFixed(4))}%`;

const LEAST_PULL = 5;

/** The edges someone meant to pull, so a shaky hand on a corner does not change the other side. */
export const meant = ({ edge, x, y }) => edge
  .replace(/[ew]/, (side) => (Math.abs(x) < LEAST_PULL ? '' : side))
  .replace(/[ns]/, (side) => (Math.abs(y) < LEAST_PULL ? '' : side));

/** Where a block is once a handle has been pulled `x` and `y` pixels. The opposite edge stays put. */
export const pulled = ({ edge, from, x, y, least }) => {
  const across = edge.includes('w') ? -x : edge.includes('e') ? x : 0;
  const down = edge.includes('n') ? -y : edge.includes('s') ? y : 0;
  const width = across ? Math.max(from.width + across, least.width) : from.width;
  const height = down ? Math.max(from.height + down, least.height) : from.height;
  return {
    left: edge.includes('w') ? from.left + from.width - width : from.left,
    top: edge.includes('n') ? from.top + from.height - height : from.top,
    width, height
  };
};

/**
 * The settings to keep. `now` is the block on screen and `parent` the box it is measured against.
 * `placed` blocks sit at their own spot; the rest stay in the flow of the page. `inside` is the
 * padding and border, above and below, of a block whose height does not count them.
 */
export const sizeToKeep = ({ edge, now, parent, placed = false, inside = 0, height }) => {
  if (!(parent.width > 0 && parent.height > 0)) return {};
  const across = /[ew]/.test(edge);
  const down = /[ns]/.test(edge) || (across && inside > 0 && /^[\d.]+(px)?$/.test(String(height ?? '')));
  return {
    ...(across && { width: share(now.width, parent.width) }),
    ...(down && { height: placed ? share(now.height, parent.height) : `${Math.round(now.height - (across ? 0 : inside))}px` }),
    ...(placed && edge.includes('w') && { left: share(now.left - parent.left, parent.width) }),
    ...(placed && edge.includes('n') && { top: share(now.top - parent.top, parent.height) })
  };
};
