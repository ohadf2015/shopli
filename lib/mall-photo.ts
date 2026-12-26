import jpeg from 'jpeg-js';
import { cdnImage, isCdnImage } from './img';
import { cleanest, cutProduct } from './mall-cut';

/** Big enough to tell a product from the words round it, small enough to look at six in one go. */
const LOOK_WIDTH = 220;
const LOOK_MS = 3000;

async function scoreOf(url: string, fetchImpl: typeof fetch): Promise<number | null> {
  if (!isCdnImage(url)) return null;
  try {
    // Without this header the CDN answers WebP, which the decoder cannot read.
    const res = await fetchImpl(cdnImage(url, LOOK_WIDTH), { headers: { accept: 'image/jpeg' }, signal: AbortSignal.timeout(LOOK_MS) });
    if (!res.ok) return null;
    const pic = jpeg.decode(Buffer.from(await res.arrayBuffer()), { useTArray: true, maxMemoryUsageInMB: 32 });
    return cutProduct(pic.data, pic.width, pic.height)?.score ?? null;
  } catch {
    return null;
  }
}

/** The photo that shows the product itself best: the cleanest one, or the seller's main photo when none is clean. */
export async function bestPhoto(photos: string[], fetchImpl: typeof fetch = fetch): Promise<string> {
  const best = cleanest(await Promise.all(photos.map((url) => scoreOf(url, fetchImpl))));
  return photos[best ?? 0];
}
