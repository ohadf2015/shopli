import type { NextApiRequest, NextApiResponse } from 'next';
import { tagged } from '../../../lib/call-source';
import { readCopy } from '../../../lib/product-copy';
import { isValidRegion } from '../../../lib/regions';

/** Tells the middleware whether a region's page for a product can be built from our own saved copy. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });
  const region = String(req.query.region || '');
  const id = String(req.query.id || '');
  if (!isValidRegion(region) || !/^\d{10,20}$/.test(id)) return res.status(400).json({ error: 'bad request' });
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).json({ held: !!(await readCopy(id, region)) });
}

export default tagged('region', handler);
