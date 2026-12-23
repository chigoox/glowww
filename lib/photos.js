// Photos straight from a phone are far larger than a page needs, so they are made
// smaller in the browser before they are sent.
export const BIGGEST_SIDE = 2000;
const SMALL_ENOUGH = 500 * 1024;

export function fitWithin(width, height, most = BIGGEST_SIDE) {
  const scale = Math.min(1, most / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function photoName(name, type, unique) {
  const plain = name.replace(/\.[^.]*$/, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${unique}-${plain || 'photo'}.${type.replace('image/', '').replace('jpeg', 'jpg')}`;
}

// Gives back a file ready to send. Throws when the browser cannot read the picture.
export async function readyToSend(file) {
  const unique = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width, height } = fitWithin(picture.width, picture.height);
  if (width === picture.width && file.size <= SMALL_ENOUGH) return new File([file], photoName(file.name, file.type, unique), { type: file.type });

  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, width, height);
  pen.drawImage(picture, 0, 0, width, height);
  const smaller = await new Promise((done) => { canvas.toBlob(done, 'image/jpeg', 0.84); });
  return new File([smaller], photoName(file.name, 'image/jpeg', unique), { type: 'image/jpeg' });
}
