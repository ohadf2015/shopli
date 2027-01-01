import type { NextApiRequest, NextApiResponse } from 'next';
import { adminAllowed, endedCookie } from '../../../lib/admin-session';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!adminAllowed(req)) return res.status(401).json({ error: 'Unauthorized' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  res.setHeader('Set-Cookie', endedCookie());
  return res.status(200).json({ ok: true });
}
