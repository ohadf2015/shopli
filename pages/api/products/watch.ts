import type { NextApiRequest, NextApiResponse } from 'next';
import { isValidRegion } from '../../../lib/regions';
import { livePriceCheck } from '../../../lib/price-check-live';

/** Called by middleware when an assistant sends a visitor to a product page, so that page builds a price record. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });
  const region = String(req.query.region || '');
  const id = String(req.query.id || '');
  if (req.method !== 'POST' || !isValidRegion(region) || !/^\d{10,20}$/.test(id)) return res.status(400).json({ error: 'bad request' });
  const result = await livePriceCheck(id, region, { watch: true });
  res.status(200).json({ ok: result.ok });
}
