// Whether a block dropped on the page takes its place in line with the blocks
// around it, or floats exactly where it was let go.

const floats = (props) => ['absolute', 'fixed'].includes(props?.position);
// These run the width of wherever they are, or belong to something that lays them out.
const ALWAYS_IN_LINE = new Set(['NavBar', 'Booking', 'FormInput']);
const LAY_OUT = new Set(['FlexBox', 'GridBox']);

// `nodes` are the editor's own, by id.
export function landsInLine(nodes, id) {
  const block = nodes[id]?.data;
  if (!block || floats(block.props)) return false;
  if (ALWAYS_IN_LINE.has(block.displayName)) return true;
  const beside = (nodes[block.parent]?.data.nodes || []).filter((other) => other !== id && nodes[other]);
  if (!beside.length) return LAY_OUT.has(nodes[block.parent]?.data.displayName);
  return beside.some((other) => !floats(nodes[other].data.props));
}
