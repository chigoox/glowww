import { borderParts, sidesOf } from '@/lib/blockSides';
import { turned } from '@/lib/panelLook';

// How a button looks before anyone changes it.
export const startsAs = {
  width: 'auto', height: 'auto', minWidth: 80, maxWidth: '', minHeight: 32, maxHeight: '',
  position: 'relative', top: '', right: '', bottom: '', left: '', zIndex: 1, display: 'inline-flex', visibility: 'visible', hidden: false,
  margin: '5px 0', padding: '8px 16px', gap: 8,
  fontFamily: 'Arial', fontSize: 14, fontWeight: '400', color: '#ffffff', textAlign: 'center', textDecoration: 'none',
  backgroundColor: '#1890ff', background: '', backgroundImage: '',
  border: '1px solid #1890ff', borderRadius: 6, borderWidth: 1, borderStyle: 'solid', borderColor: '#1890ff',
  boxShadow: '0 2px 4px rgba(0,0,0,0.1)', opacity: 1, transform: 'none', filter: 'none', transition: 'all 0.3s ease',
  flexDirection: 'row', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
};

function edge(p) {
  if (p.border && p.border !== startsAs.border) return borderParts(p.border);
  const recoloured = p.background || p.backgroundColor !== startsAs.backgroundColor;
  const untouched = p.borderColor === startsAs.borderColor;
  return { borderWidth: p.borderWidth, borderStyle: p.borderStyle, borderColor: recoloured && untouched ? 'transparent' : p.borderColor };
}

const PLAIN = ['overflow', 'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'position', 'top', 'right', 'bottom', 'left', 'zIndex', 'display', 'gap',
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'color', 'textAlign', 'textDecoration', 'backgroundImage',
  'boxShadow', 'opacity', 'transform', 'filter', 'transition', 'flexDirection', 'alignItems', 'justifyContent'];

// The look of a button, from the settings saved with it. An emptied setting goes back to
// how a button starts.
export function buttonStyle(given) {
  const p = { ...startsAs };
  for (const [name, value] of Object.entries(given)) if (value !== undefined && value !== null && value !== '') p[name] = value;
  // The background first: a picture set as well has to come after it to show.
  const style = { [p.background ? 'background' : 'backgroundColor']: p.background || p.backgroundColor, userSelect: 'none', visibility: p.hidden ? 'hidden' : p.visibility };
  for (const name of PLAIN) if (p[name] !== undefined && p[name] !== '') style[name] = p[name];
  return { ...style, ...sidesOf({ ...p, ...edge(p) }), ...turned(p) };
}

// What every new button is saved with.
export const NEW_BUTTON = {
  // Content & Text
  text: "Click Me",
  // Visual styling
  buttonType: "primary",
  size: "medium",
  ...startsAs,
  // Interaction
  disabled: false,
  // Link behavior
  href: "",
  target: "_blank",
  rel: "noopener noreferrer",
  // Accessibility
  title: "",
  className: "",
  id: "",
  role: "button",
  ariaLabel: "",
  tabIndex: 0,
  // Action system
  actionType: "none",
  targetNodeId: "",
  scrollOffset: 0,
  animationType: "fadeIn",
  scriptComponentId: "",
  confirmDialog: false,
  confirmMessage: "Are you sure?",
  // Icon system
  showIcon: false,
  iconName: "HomeOutlined",
  iconPosition: "before",
  // Controls system
  controls: [],
  // Script system
  customScript: "",
  // Navigation system
  navigationType: "none",
  navigationUrl: "",
  navigationPage: "",
  scrollTarget: "",
  openInNewTab: false
};
