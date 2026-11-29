import crypto from 'crypto';
import type { NextApiRequest } from 'next';

export function authorized(req: NextApiRequest): boolean {
  const token = process.env.ADMIN_TOKEN;
  if (!token) return false;
  const header = req.headers['x-admin-token'];
  const provided = typeof header === 'string' ? header : Array.isArray(header) ? header[0] : undefined;
  if (typeof provided !== 'string') return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(token);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
