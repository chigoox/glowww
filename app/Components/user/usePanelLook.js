import { useNode } from '@craftjs/core';
import { panelLook, turned } from '@/lib/panelLook';

// The style a block drew for itself, with what the Style panel saved on top.
export default function usePanelLook(drawn) {
  const { given, starts } = useNode((node) => ({ given: node.data.props, starts: node.data.type.craft?.props }));
  return panelLook(drawn, given, starts || {});
}

// For the blocks that draw every other setting themselves.
export const useTurned = () => useNode((node) => ({ how: turned(node.data.props) })).how;
