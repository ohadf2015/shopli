import type { NextApiRequest, NextApiResponse } from 'next';
import { isValidRegion } from '../../../lib/regions';
import { livePriceCheck } from '../../../lib/price-check-live';
import { WATCH_LANDED_PER_DAY, WATCH_NEW_PER_DAY, watchProduct } from '../../../lib/trend-velocity';
import { db, recordLanding } from '../../../lib/trend-store';

const CAP = WATCH_NEW_PER_DAY + WATCH_LANDED_PER_DAY;

/** Called by middleware when an assistant sends a visitor to a product page, so that page builds a price record. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });
  const region = String(req.query.region || '');
  const id = String(req.query.id || '');
  if (req.method !== 'POST' || !isValidRegion(region) || !/^\d{10,20}$/.test(id)) return res.status(400).json({ error: 'bad request' });
  const src = String(req.query.src || '');
  const sql = db();
  if (sql && /^[a-z.]{2,20}$/.test(src)) await recordLanding(sql, region, id, src).catch((e) => console.warn('landing not stored', String(e).slice(0, 200)));
  const result = await livePriceCheck(id, region, { watch: true, cap: CAP });
  // A slow or failed live lookup still puts the page on the daily sweep.
  if (!result.ok) await watchProduct(region, { id }, 'id', CAP);
  res.status(200).json({ ok: result.ok });
}
