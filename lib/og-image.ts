import { sniffImageType } from './image-sniff';

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'alicdn.com' ||
    host.endsWith('.alicdn.com') ||
    host === 'aliexpress-media.com' ||
    host.endsWith('.aliexpress-media.com')
  );
}

/**
 * Fetch a remote product image and inline it as a data URI so satori never
 * has to fetch during render (a failed render-time fetch kills the whole
 * ImageResponse stream -> empty 200 body). Returns null on any failure.
 */
export async function fetchImageAsDataUri(url: string | null): Promise<string | null> {
  if (!url || !/^https:\/\//i.test(url)) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (!isAllowedImageHost(parsed.hostname)) return null;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; shopli-og/1.0)', Accept: 'image/jpeg,image/png;q=0.9' },
    });
    if (!res.ok) return null;
    // Re-check the final URL after redirects so we never follow off-allowlist.
    try {
      const finalUrl = new URL(res.url);
      if (finalUrl.protocol !== 'https:' || !isAllowedImageHost(finalUrl.hostname)) return null;
    } catch {
      return null;
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > 3 * 1024 * 1024) return null;
    const contentType = sniffImageType(buf);
    if (!contentType) return null;
    let binary = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < buf.length; i += CHUNK) {
      binary += String.fromCharCode(...buf.subarray(i, i + CHUNK));
    }
    return `data:${contentType};base64,${btoa(binary)}`;
  } catch {
    return null;
  }
}
