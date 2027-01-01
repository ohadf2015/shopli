import type { NextApiRequest, NextApiResponse } from 'next';
import { ownerOnly } from '../../../lib/admin-session';
import { loadCallsReport } from '../../../lib/ali-calls-report';
import { ensureCallsTable } from '../../../lib/ali-limiter';
import { ensureWantedTable } from '../../../lib/wanted-prices';

/** AliExpress calls and the age of saved prices, for /admin/aliexpress-calls. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!(await ownerOnly(req))) return res.status(401).json({ error: 'Unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  try {
    const sql = require('@neondatabase/serverless').neon(url);
    await Promise.all([ensureCallsTable(sql), ensureWantedTable(sql)]);
    return res.status(200).json(await loadCallsReport(sql));
  } catch (e: any) {
    console.error('[ADMIN-ALI-CALLS]', e?.message || e);
    return res.status(500).json({ error: 'Could not read the call counts.' });
  }
}
