/**
 * Our own mark on an AliExpress exit: the product clicked and when, nothing about
 * the visitor. AliExpress carries `af` and `dp` from the link to the order's
 * custom_parameters; its link API ignores them, so they go on the finished link.
 */
export interface ClickMark { productId: string; at: string; region: string | null }

const MARK_RE = /(?<!\d)(\d{6,20})-([0-9a-z]{6,7})(?![0-9a-z])/;
const REGION_RE = /"af"\s*:\s*"([a-z]{2})"/;

export function markLink(link: string, productId: string | null, region: unknown, now = Date.now()): string {
  if (!productId) return link;
  try {
    const url = new URL(link);
    url.searchParams.set('dp', `${productId}-${Math.floor(now / 1000).toString(36)}`);
    if (typeof region === 'string' && /^[a-z]{2}$/.test(region)) url.searchParams.set('af', region);
    return url.toString();
  } catch {
    return link;
  }
}

/** The mark an order came back with; AliExpress sends the field as an object or as JSON text. */
export function readMark(custom: unknown): ClickMark | null {
  if (!custom) return null;
  const text = (typeof custom === 'string' ? custom : JSON.stringify(custom)).replace(/\\"/g, '"');
  const m = MARK_RE.exec(text);
  if (!m) return null;
  return { productId: m[1], at: new Date(parseInt(m[2], 36) * 1000).toISOString(), region: REGION_RE.exec(text)?.[1] ?? null };
}
