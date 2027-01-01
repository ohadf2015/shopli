import type { NextApiRequest, NextApiResponse } from 'next';
import { fromThisSite, passwordMatches, sessionCookie } from '../../../lib/admin-session';
import { overLimit, rateLimiter } from '../../../lib/rate-limit';

export const config = { api: { bodyParser: { sizeLimit: '2kb' } } };

/** Five tries at once, then one every 30 seconds. Per server instance: the length of the token is the real defence. */
const allow = rateLimiter(5, 1 / 30);

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const secret = process.env.ADMIN_TOKEN;
  if (!secret) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!fromThisSite(req)) return res.status(403).json({ error: 'Sign in from the admin page.' });
  if (overLimit(allow, req, res, {})) return;
  if (!passwordMatches(req.body?.token, secret)) {
    console.warn('[ADMIN-LOGIN] refused');
    return res.status(401).json({ error: 'That token is not right.' });
  }
  res.setHeader('Set-Cookie', sessionCookie(secret));
  return res.status(200).json({ ok: true });
}
