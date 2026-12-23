const nameOf = (block) => (typeof block?.type === 'string' ? block.type : block?.type?.resolvedName);

// The blocks a page can really show, from the top down. One without a type, or that `knows`
// (given its name and settings) says no to, goes with every mention of it. null when there is no page at all.
export function mendPage(saved, knows = () => true) {
  const kept = {};
  const keep = (id) => {
    const name = nameOf(saved?.[id]);
    if (!name || !knows(name, saved[id].props || {}) || kept[id]) return false;
    const block = kept[id] = { ...saved[id], type: { resolvedName: name }, props: saved[id].props || {} };
    block.nodes = (block.nodes || []).filter(keep);
    block.linkedNodes = Object.fromEntries(Object.entries(block.linkedNodes || {}).filter(([, inside]) => keep(inside)));
    return true;
  };
  return keep('ROOT') ? kept : null;
}
