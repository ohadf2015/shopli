import type { IncomingMessage } from 'http';
import type { NextApiRequest, NextApiResponse } from 'next';

/**
 * Requests one address may make, per function instance: `burst` at once, then `perSecond`.
 * Cheap on purpose. The CDN answers repeats; this only stops one script from keeping an instance busy.
 */
export function rateLimiter(burst: number, perSecond: number, max = 5000) {
  const seen = new Map<string, { left: number; at: number }>();
  return (key: string, now = Date.now()): boolean => {
    const s = seen.get(key);
    const left = Math.min(burst, (s?.left ?? burst) + ((now - (s?.at ?? now)) / 1000) * perSecond);
    seen.delete(key);
    seen.set(key, { left: left >= 1 ? left - 1 : left, at: now });
    if (seen.size > max) seen.delete(seen.keys().next().value as string);
    return left >= 1;
  };
}

/** One IPv6 line holds endless addresses, so its first half stands for all of them. */
function networkOf(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.toLowerCase().split('::').map((half) => half.split(':').filter(Boolean));
  const gap = tail ? Math.max(8 - head.length - tail.length, 0) : 0;
  return [...head, ...Array(gap).fill('0'), ...(tail ?? [])].slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':');
}

export const clientAddress = (req: IncomingMessage): string => networkOf(
  String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim(),
);

/** Limits for the open product endpoints: the first group asks AliExpress, the second reads our own tables. */
export const PRODUCT_LIMIT = { burst: 60, perSecond: 2 };
export const OWN_DATA_LIMIT = { burst: 120, perSecond: 4 };

/** Answers 429 and returns true when the address has used up its requests. */
export function overLimit(allow: (key: string) => boolean, req: NextApiRequest, res: NextApiResponse, body: Record<string, unknown> = { success: false }): boolean {
  if (allow(clientAddress(req))) return false;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Retry-After', '5');
  res.status(429).json({ ...body, error: 'slow down' });
  return true;
}
