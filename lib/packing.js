// Pages are squeezed before they are saved, so more fits in one database record.
import pako from 'pako';

export const unpack = (packed) => pako.inflate(Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0)), { to: 'string' });

// Built up in pieces: handing a big page over in one go overflows the stack.
const PIECE = 8192;
export function pack(text) {
  const bytes = pako.deflate(text);
  let letters = '';
  for (let at = 0; at < bytes.length; at += PIECE) letters += String.fromCharCode(...bytes.subarray(at, at + PIECE));
  return btoa(letters);
}
