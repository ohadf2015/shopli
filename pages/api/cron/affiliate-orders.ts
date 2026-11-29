import type { NextApiRequest, NextApiResponse } from 'next';
import { syncAffiliateOrders } from '../../../lib/affiliate-orders';

const DEADLINE_MS = 90_000;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  if (req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  const dry = req.query.dry === '1' || req.query.dry === 'true';
  const result = await syncAffiliateOrders({ dryRun: dry, deadlineMs: DEADLINE_MS });
  res.setHeader('Cache-Control', 'no-store');
  return res.status(result.ok ? 200 : 502).json(result);
}
