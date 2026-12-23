// How a box, row or grid is measured and spaced, from what its owner set.

// A share of the space around it has to include its own padding and border, or it sticks out.
export const sizedBy = (boxSizing, width) => (boxSizing === 'content-box' && /%\s*$/.test(String(width)) ? 'border-box' : boxSizing);

// Every saved block says 0 between its rows and between its columns, which would cancel the
// space set for both. So 0 means nobody set it. "0px" still means none.
export const ownGap = (gap) => gap || undefined;
