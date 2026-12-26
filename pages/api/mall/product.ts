import type { NextApiRequest, NextApiResponse } from 'next';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from '../../../lib/cache';
import { tagged } from '../../../lib/call-source';
import { loadMallProduct } from '../../../lib/mall-load';
import { goProductId } from '../../../lib/out-link';
import { isValidRegion } from '../../../lib/regions';

/** Photos and facts of one product in the 3D mall, the same ones its product page shows. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const region = String(req.query.region ?? '');
  const id = goProductId(req.query.id);
  if (!id || !isValidRegion(region)) return res.status(400).json({ error: 'unknown product' });
  const info = await loadMallProduct(id, region);
  cacheIfNotEmpty(res, !!info, PRICE_PAGE_CACHE);
  return info ? res.status(200).json(info) : res.status(404).json({ error: 'not in the mall today' });
}

export default tagged('mall', handler);
