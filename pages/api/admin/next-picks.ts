import type { NextApiRequest, NextApiResponse } from 'next';
import { ownerOnly } from '../../../lib/admin-session';
import { loadNextPicks, PICK_REGIONS } from '../../../lib/next-picks';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!(await ownerOnly(req))) return res.status(401).json({ error: 'Unauthorized' });
  const region = PICK_REGIONS.find((r) => r === req.query.region);
  if (!region) return res.status(400).json({ error: 'Pick one of the listed countries.' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  try {
    const { neon } = require('@neondatabase/serverless');
    return res.status(200).json(await loadNextPicks(neon(url), region));
  } catch (e: any) {
    console.error('[ADMIN-NEXT-PICKS]', e?.message || e);
    return res.status(500).json({ error: 'Could not read the next picks.' });
  }
}
