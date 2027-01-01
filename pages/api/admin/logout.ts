import type { NextApiRequest, NextApiResponse } from 'next';
import { endSessions, endedCookie, ownerOnly } from '../../../lib/admin-session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!(await ownerOnly(req))) return res.status(401).json({ error: 'Unauthorized' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  await endSessions();
  res.setHeader('Set-Cookie', endedCookie());
  return res.status(200).json({ ok: true });
}
