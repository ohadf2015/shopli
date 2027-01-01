import type { NextApiRequest, NextApiResponse } from 'next';
import { ownerOnly } from '../../../lib/admin-session';
import { loadEarningsRows, loadSyncStatus, summarizeEarnings } from '../../../lib/affiliate-orders';
import { tagged } from '../../../lib/call-source';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!(await ownerOnly(req))) return res.status(401).json({ error: 'Unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  try {
    const { neon } = require('@neondatabase/serverless');
    const sql = neon(url);
    const rows = await loadEarningsRows(sql, 90);
    const sync = await loadSyncStatus(sql);
    return res.status(200).json({
      sync,
      windows: [30, 90].map((days) => ({ days, currencies: summarizeEarnings(rows, days) })),
    });
  } catch (e: any) {
    console.error('[ADMIN-EARNINGS]', e?.message || e);
    return res.status(500).json({ error: 'Could not read earnings.' });
  }
}

export default tagged('admin', handler);
