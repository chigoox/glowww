// A page kept as a file on someone's computer.
import { unpack } from '@/lib/packing';
import { pageOf } from '@/lib/templatePage';

// The page in a file, as text the editor can open, or null when it isn't one.
// Files ending in .glow are squeezed; that is how pages used to be downloaded.
export function pageFromFile(contents) {
  const text = contents.trim();
  let nodes = pageOf(text);
  if (!nodes) {
    try {
      nodes = pageOf(unpack(text));
    } catch {
      return null;
    }
  }
  return nodes && JSON.stringify(nodes);
}

export const fileNameFor = (pageName) => `${pageName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'page'}.json`;

export function downloadPage(page, pageName) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(JSON.parse(page), null, 2)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: fileNameFor(pageName) }).click();
  URL.revokeObjectURL(url);
}
