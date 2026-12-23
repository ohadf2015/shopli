import type { NextApiRequest, NextApiResponse } from 'next';
import { isValidRegion } from '../../../lib/regions';
import { loadStarter } from '../../../lib/starter-load';
import { PRICE_PAGE_CACHE } from '../../../lib/cache';
import { tagged } from '../../../lib/call-source';

/** Today's picks for an empty wishlist or compare page, at the price their product pages show. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const region = String(req.query.region || '').toLowerCase();
  if (!isValidRegion(region)) {
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    return res.status(400).json({ cards: [] });
  }
  const { cards, checked } = await loadStarter(region).catch(() => ({ cards: [], checked: false }));
  const cacheControl = checked && cards.length ? PRICE_PAGE_CACHE : 'public, s-maxage=30, must-revalidate';
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('Vercel-CDN-Cache-Control', cacheControl);
  return res.status(200).json({ cards });
}

export default tagged('card', handler);
