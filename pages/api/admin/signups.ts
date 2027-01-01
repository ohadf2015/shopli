import type { NextApiRequest, NextApiResponse } from 'next';
import { ownerOnly } from '../../../lib/admin-session';
import { ensureNewsletterTable } from '../../../lib/newsletter';
import { loadSignups } from '../../../lib/signups-admin';

/** Email and price alert sign-ups for the admin page. Shoppers' addresses: admin only, never cached. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.ADMIN_TOKEN) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!(await ownerOnly(req))) return res.status(401).json({ error: 'Unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  try {
    const { neon } = require('@neondatabase/serverless');
    const sql = neon(url);
    await ensureNewsletterTable(sql);
    return res.status(200).json(await loadSignups(sql));
  } catch (e: any) {
    console.error('[ADMIN-SIGNUPS]', e?.message || e);
    return res.status(500).json({ error: 'Could not read the sign-ups.' });
  }
}
