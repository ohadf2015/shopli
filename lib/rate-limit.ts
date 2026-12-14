import type { IncomingMessage } from 'http';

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

export const clientAddress = (req: IncomingMessage): string =>
  String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
