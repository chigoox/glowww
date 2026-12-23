const EDGES = ['Top', 'Right', 'Bottom', 'Left'];
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];

// Each setting, the settings for one side of it, and what a side is when nobody said.
const SETTINGS = {
  padding: [EDGES.map((edge) => `padding${edge}`), '0px'],
  margin: [EDGES.map((edge) => `margin${edge}`), '0px'],
  borderWidth: [EDGES.map((edge) => `border${edge}Width`), '0px'],
  borderStyle: [EDGES.map((edge) => `border${edge}Style`), 'none'],
  borderColor: [EDGES.map((edge) => `border${edge}Color`), 'currentcolor'],
  borderRadius: [CORNERS.map((corner) => `border${corner}Radius`), '0px']
};

export const said = (value) => value !== undefined && value !== null && value !== '';
const written = (value) => (typeof value === 'number' ? `${value}px` : String(value));

// "8px 16px" is four sides too, and rgb(1, 2, 3) is one word.
export const four = (value) => {
  const [top, right = top, bottom = top, left = right] = written(value).trim().split(/\s+(?![^(]*\))/);
  return [top, right, bottom, left];
};

// The spacing, border and corners of a block. The Style panel saves them one side at a
// time; older pages and new blocks have one value for all four.
export function sidesOf(props) {
  const style = {};
  for (const [name, [sides, otherwise]] of Object.entries(SETTINGS)) {
    const all = props[name];
    if (sides.some((side) => said(props[side]))) {
      const rest = four(said(all) ? all : otherwise);
      style[name] = sides.map((side, i) => (said(props[side]) ? written(props[side]) : rest[i])).join(' ');
    } else if (said(all)) style[name] = all;
  }
  return style;
}

const LINES = /\b(none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset)\b/;
const WIDTH = /(^|\s)(\d*\.?\d+(?:px|em|rem)?|thin|medium|thick)(?=\s|$)/;

// "2px dashed #333" in its three parts.
export function borderParts(border) {
  const style = border.match(LINES)?.[0] || 'none';
  const width = border.match(WIDTH)?.[2];
  return {
    borderStyle: style,
    borderWidth: style === 'none' ? 0 : /^\d*\.?\d+$/.test(width || '') ? Number(width) : width || 'medium',
    borderColor: border.replace(LINES, '').replace(WIDTH, '').trim() || 'currentcolor'
  };
}
