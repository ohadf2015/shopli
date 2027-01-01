import type { NextApiRequest, NextApiResponse } from 'next';
import { ownerOnly } from '../../../lib/admin-session';
import { tagged } from '../../../lib/call-source';
import { loadOverview } from '../../../lib/admin-overview';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!(await ownerOnly(req))) return res.status(401).json({ error: 'Unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  try {
    const { neon } = require('@neondatabase/serverless');
    return res.status(200).json(await loadOverview(neon(url)));
  } catch (e: any) {
    console.error('[ADMIN-OVERVIEW]', e?.message || e);
    return res.status(500).json({ error: 'Could not read the overview.' });
  }
}

export default tagged('admin', handler);
