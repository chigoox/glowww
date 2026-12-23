// Passes on a picture kept somewhere else, so the browser can keep its own copy. Server only.
const BIGGEST = 20 * 1024 * 1024;
const PICTURE = /^image\/(jpeg|png|webp|gif|avif)$/;

// `address` must already be known to be safe to open. Gives back null when there's no picture there.
export async function handOver(address) {
  try {
    const found = await fetch(address, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const type = (found.headers.get('content-type') || '').split(';')[0];
    if (!found.ok || !PICTURE.test(type) || Number(found.headers.get('content-length')) > BIGGEST) return null;
    const picture = await found.arrayBuffer();
    if (picture.byteLength > BIGGEST) return null;
    return new Response(picture, { headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Could not get a picture:', error.message);
    return null;
  }
}
