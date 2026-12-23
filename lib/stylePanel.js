// What the Style panel offers for each block. Every setting named here changes how that
// block looks: __tests__/editor/stylePanel.test.js draws each one to make sure.
const EDGES = ['Top', 'Right', 'Bottom', 'Left'];
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];

const SETTINGS = {
  size: ['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight'],
  space: [...EDGES.map((edge) => `padding${edge}`), ...EDGES.map((edge) => `margin${edge}`)],
  arrange: ['display', 'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'justifyItems', 'gridTemplateColumns', 'gap', 'overflow'],
  text: ['fontFamily', 'fontSize', 'fontWeight', 'color', 'lineHeight', 'letterSpacing', 'textAlign', 'textDecoration', 'fontStyle'],
  color: ['backgroundColor'],
  picture: ['backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat'],
  border: [...EDGES.flatMap((edge) => [`border${edge}Width`, `border${edge}Style`, `border${edge}Color`]), ...CORNERS.map((corner) => `border${corner}Radius`)],
  effects: ['opacity', 'boxShadow', 'filter', 'rotate', 'scale'],
  place: ['position', 'left', 'top', 'zIndex'],
  name: ['id'],
  heading: ['heading']
};

const HOLDS_BLOCKS = ['size', 'space', 'arrange', 'text', 'color', 'picture', 'border', 'effects', 'place', 'name'];
const HOLDS_WORDS = ['size', 'space', 'text', 'color', 'border', 'effects', 'place', 'name'];
const SHOWS_MEDIA = ['size', 'space', 'border', 'effects', 'place', 'name'];

const PARTS = {
  Root: ['space', 'arrange', 'text', 'color', 'picture'],
  Box: HOLDS_BLOCKS, FlexBox: HOLDS_BLOCKS, GridBox: HOLDS_BLOCKS,
  Text: [...HOLDS_WORDS, 'heading'], Paragraph: HOLDS_WORDS, Link: HOLDS_WORDS, Button: HOLDS_WORDS,
  Image: SHOWS_MEDIA, Video: SHOWS_MEDIA, Carousel: SHOWS_MEDIA,
  // The menu, forms, questions and the shop have settings of their own for the rest.
  NavBar: ['space', 'color', 'border', 'effects', 'name'],
  Form: ['size', 'space', 'color', 'picture', 'border', 'effects', 'place', 'name'],
  Booking: ['size', 'space', 'text', 'color', 'border', 'effects', 'place', 'name'],
  FormInput: ['size', 'space', 'color', 'border', 'effects'],
  ShopFlexBox: ['size', 'space', 'arrange', 'color', 'picture', 'border', 'effects', 'place', 'name']
};

export const partsFor = (block) => PARTS[block === 'CraftButton' ? 'Button' : block] || [];
export const settingsFor = (block) => partsFor(block).flatMap((part) => SETTINGS[part]);
