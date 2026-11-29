import type { NextApiRequest, NextApiResponse } from 'next';
import { parseBeacon, recordStats } from '../../../lib/discovery-beacon';

export const config = { api: { bodyParser: { sizeLimit: '16kb' } } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const rows = parseBeacon(req.body, req.headers['user-agent'], req.headers['x-vercel-ip-country']);
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (rows && url) {
    try {
      const { neon } = require('@neondatabase/serverless');
      await recordStats(neon(url), rows);
    } catch {
      /* stats are best-effort */
    }
  }
  return res.status(204).end();
}
