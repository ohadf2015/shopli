import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { loadAlertList } from '../../../lib/price-alert-admin';

/** Price alert sign-ups for the admin page. Shoppers' addresses: admin token only, never cached. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  try {
    const { neon } = require('@neondatabase/serverless');
    return res.status(200).json({ subscribers: await loadAlertList(neon(url)) });
  } catch (e: any) {
    console.error('[ADMIN-PRICE-ALERTS]', e?.message || e);
    return res.status(500).json({ error: 'Could not read price alerts.' });
  }
}
