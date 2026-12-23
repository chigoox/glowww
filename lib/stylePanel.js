// What the Style panel offers for each block. Every setting named here changes how that
// block looks: __tests__/editor/stylePanel.test.js draws each one to make sure.
const EDGES = ['Top', 'Right', 'Bottom', 'Left'];
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];

const SETTINGS = {
  size: ['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight'],
  space: [...EDGES.map((edge) => `padding${edge}`), ...EDGES.map((edge) => `margin${edge}`)],
  arrange: ['flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'gap'],
  text: ['fontFamily', 'fontSize', 'fontWeight', 'color', 'lineHeight', 'letterSpacing', 'textAlign', 'textDecoration'],
  color: ['backgroundColor'],
  picture: ['backgroundImage'],
  border: [...EDGES.flatMap((edge) => [`border${edge}Width`, `border${edge}Style`, `border${edge}Color`]), ...CORNERS.map((corner) => `border${corner}Radius`)],
  effects: ['opacity', 'boxShadow', 'filter', 'rotate', 'scale'],
  place: ['position', 'left', 'top', 'zIndex']
};

const HOLDS_BLOCKS = ['size', 'space', 'arrange', 'text', 'color', 'picture', 'border', 'effects', 'place'];
const HOLDS_WORDS = ['size', 'space', 'text', 'color', 'border', 'effects', 'place'];
const SHOWS_MEDIA = ['size', 'space', 'border', 'effects', 'place'];

const PARTS = {
  Root: ['space', 'arrange', 'text', 'color', 'picture'],
  Box: HOLDS_BLOCKS, FlexBox: HOLDS_BLOCKS, GridBox: HOLDS_BLOCKS,
  Text: HOLDS_WORDS, Paragraph: HOLDS_WORDS, Link: HOLDS_WORDS, Button: HOLDS_WORDS,
  Image: SHOWS_MEDIA, Video: SHOWS_MEDIA, Carousel: SHOWS_MEDIA,
  // The menu, forms, questions and the shop have settings of their own for the rest.
  NavBar: ['space', 'color', 'border', 'effects'],
  Form: ['size', 'space', 'color', 'picture', 'border', 'effects', 'place'],
  FormInput: ['size', 'space', 'color', 'border', 'effects'],
  ShopFlexBox: ['size', 'space', 'arrange', 'color', 'picture', 'border', 'effects', 'place']
};

export const partsFor = (block) => PARTS[block === 'CraftButton' ? 'Button' : block] || [];
export const settingsFor = (block) => partsFor(block).flatMap((part) => SETTINGS[part]);
