// Which presses of the mouse pick blocks, and which belong to whatever is under it.
const PAGE = '.site-canvas';
const PICKED = '.multi-select-bounding-box, .multi-selected-element';
const CONTROLS = '[contenteditable]:not([contenteditable="false"]), button, input, select, textarea';
const HANDLES = '.pill-control, [title*="Resize"], [title*="Drag"], [title*="move"], .ant-dropdown, .context-menu';

const onPage = ({ button, target }, ...except) => button === 0 && Boolean(target.closest?.(PAGE)) && !except.some((selector) => target.closest(selector));

/** Whether dragging from here draws a box around the blocks to pick. */
export const startsBox = (event) => onPage(event, PICKED, CONTROLS);

/** Whether this click lets go of the blocks picked together. */
export const endsPicking = (event) => !event.ctrlKey && !event.metaKey && onPage(event, PICKED, HANDLES);
