// How a saved setting is written in CSS: a plain number is pixels where CSS wants a length,
// and stays a number everywhere else. Text such as "50%" or "2rem" is kept as it is.
const UNITLESS = new Set([
  'opacity','zIndex','lineHeight','fontWeight','flexGrow','flexShrink','order'
]);

const DIMENSION_PROPS = new Set([
  'width','height','minWidth','maxWidth','minHeight','maxHeight',
  'top','right','bottom','left','margin','marginTop','marginRight','marginBottom','marginLeft',
  'padding','paddingTop','paddingRight','paddingBottom','paddingLeft','gap','rowGap','columnGap','fontSize','letterSpacing','wordSpacing','textIndent','borderRadius','borderWidth','flexBasis'
]);

export function normalizeUnit(value, property){
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    if (UNITLESS.has(property)) return value;
    if (DIMENSION_PROPS.has(property)) return `${value}px`;
  }
  return value;
}

export function positionalStyles({ position, top, right, bottom, left }){
  return {
    position,
    top: normalizeUnit(top,'top'),
    right: normalizeUnit(right,'right'),
    bottom: normalizeUnit(bottom,'bottom'),
    left: normalizeUnit(left,'left')
  };
}

export function sizeStyles({ width, height, minWidth, minHeight, maxWidth, maxHeight }){
  return {
    width: normalizeUnit(width,'width'),
    height: normalizeUnit(height,'height'),
    minWidth: normalizeUnit(minWidth,'minWidth'),
    minHeight: normalizeUnit(minHeight,'minHeight'),
    maxWidth: normalizeUnit(maxWidth,'maxWidth'),
    maxHeight: normalizeUnit(maxHeight,'maxHeight')
  };
}
