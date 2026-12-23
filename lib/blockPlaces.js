// Where a new block goes when it is added by tapping the page or from the right-click menu.
import { areaName } from '@/lib/formFields';

export const NEEDS_FORM = 'Questions go on a form. Add a form first, then add this to it.';

const BOXES = new Set(['Box', 'FlexBox', 'GridBox']);
const holdsBlocks = ({ displayName, isCanvas, props }) => displayName !== 'Form' && displayName !== 'InputDropArea' && (isCanvas || props?.canvas || BOXES.has(displayName));

// The block to put it in, starting from the one it was added on. `read(id)` gives a block's
// data. Questions only go on a form, so theirs is null when there is no form around.
export function placeFor(read, start, name) {
  const question = name === 'FormInput';
  for (let id = start, block = read(id); block; id = block.parent, block = read(id)) {
    if (question && block.displayName === 'InputDropArea') return id;
    if (question && block.displayName === 'Form') return block.linkedNodes[areaName(block.linkedNodes, id)] || null;
    if (!question && holdsBlocks(block)) return id;
  }
  return question ? null : 'ROOT';
}

// Which blocks the Delete key takes away. A question's label can't go alone, so it takes the
// question with it; a box built into a block stays, and so does the page.
export function takeable(read, picked) {
  const partOf = (id) => Object.values(read(read(id)?.parent)?.linkedNodes || {}).includes(id);
  const wanted = picked.map((id) => (partOf(id) && !read(id).isCanvas ? read(id).parent : id))
    .filter((id) => id !== 'ROOT' && read(id) && !partOf(id));
  const above = (id) => { const { parent } = read(id) || {}; return parent ? [parent, ...above(parent)] : []; };
  return [...new Set(wanted)].filter((id) => !above(id).some((owner) => wanted.includes(owner)));
}
