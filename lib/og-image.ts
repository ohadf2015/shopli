import { sniffImageType } from './image-sniff';
import { cdnImage } from './img';

const MAX_BYTES = 3 * 1024 * 1024;

function isAllowedImageUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && ['alicdn.com', 'aliexpress-media.com'].some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

/** The widest a drawn card shows a photo, and the largest copy the photo host makes. */
const CARD_PHOTO = 960;

/**
 * A product photo's bytes, from the photo hosts of AliExpress only. Null on any failure. Sellers upload originals of
 * several megabytes, too large to draw, so the host's own smaller copy is asked for first.
 */
export async function fetchPhoto(url: string | null): Promise<Uint8Array | null> {
  if (!url || !isAllowedImageUrl(url)) return null;
  const small = cdnImage(url, CARD_PHOTO);
  return (await photoBytes(small)) ?? (small === url ? null : photoBytes(url));
}

async function photoBytes(url: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; shopli-og/1.0)', Accept: 'image/jpeg,image/png;q=0.9' },
    });
    // The final URL is checked again, so a redirect never leads off the allowed hosts.
    if (!res.ok || !isAllowedImageUrl(res.url)) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.byteLength > 0 && bytes.byteLength <= MAX_BYTES ? bytes : null;
  } catch {
    return null;
  }
}

function dataUri(bytes: Uint8Array): string | null {
  const type = sniffImageType(bytes);
  if (!type) return null;
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return `data:${type};base64,${btoa(binary)}`;
}

/**
 * Fetch a remote product image and inline it as a data URI so satori never
 * has to fetch during render (a failed render-time fetch kills the whole
 * ImageResponse stream -> empty 200 body). Returns null on any failure.
 *
 * Some photos are WebP whatever we ask for, and satori can't draw those. With `site`, our own
 * address, such a photo is fetched again as a JPEG from pages/api/og/photo.ts.
 */
export async function fetchImageAsDataUri(url: string | null, site?: string): Promise<string | null> {
  const bytes = await fetchPhoto(url);
  if (!bytes) return null;
  const drawn = dataUri(bytes);
  if (drawn || !site) return drawn;
  try {
    const res = await fetch(`${site}/api/og/photo?url=${encodeURIComponent(url!)}`, { signal: AbortSignal.timeout(8000) });
    return res.ok ? dataUri(new Uint8Array(await res.arrayBuffer())) : null;
  } catch {
    return null;
  }
}
