import type { NextApiRequest, NextApiResponse } from 'next';
import { withOrigin } from './call-source';
import { syncAffiliateOrders, type SyncOptions, type SyncResult } from './affiliate-orders';

const DEADLINE_MS = 90_000;

/** A cron route that syncs the last `windowDays` of affiliate orders; `?dry=1` reads without writing. */
export function syncCronHandler(windowDays: number, sync: (opts: SyncOptions) => Promise<SyncResult> = syncAffiliateOrders) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    const secret = process.env.CRON_SECRET;
    if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
    if (req.headers.authorization !== `Bearer ${secret}`) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    const dry = req.query.dry === '1' || req.query.dry === 'true';
    const result = await withOrigin('cron:affiliate-orders', false, () => sync({ dryRun: dry, deadlineMs: DEADLINE_MS, windowDays }));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.ok ? 200 : 502).json(result);
  };
}
