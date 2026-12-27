import type { NextApiRequest, NextApiResponse } from 'next';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from '../../../lib/cache';
import { tagged } from '../../../lib/call-source';
import { loadMall } from '../../../lib/mall-load';
import { getRegion, isValidRegion } from '../../../lib/regions';

/** What is on the shelves of the 3D mall today, for one region. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const region = String(req.query.region ?? '');
  if (!isValidRegion(region)) return res.status(400).json({ error: 'unknown region' });
  const { currency, currencySymbol } = getRegion(region);
  const day = await loadMall(region);
  cacheIfNotEmpty(res, day.items.length > 0, PRICE_PAGE_CACHE);
  return res.status(200).json({ region, currency, symbol: currencySymbol, build: process.env.SITE_BUILD ?? '', ...day });
}

export default tagged('mall', handler);
