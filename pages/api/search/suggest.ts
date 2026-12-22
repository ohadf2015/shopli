import type { NextApiRequest, NextApiResponse } from 'next';
import { searchText } from '../../../lib/ae-link';
import { clientAddress, rateLimiter } from '../../../lib/rate-limit';
import { isValidRegion } from '../../../lib/regions';
import { suggest } from '../../../lib/search-catalogue';
import { searchKey } from '../../../lib/search-results';

const allow = rateLimiter(60, 6);

/** Live results for the search box. Without `q` it only wakes the region's records, so the first letter finds them read. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
  const { region, q } = req.query;
  if (typeof region !== 'string' || !isValidRegion(region)) return res.status(400).json({ error: 'region' });
  if (!allow(clientAddress(req))) return res.status(429).json({ error: 'slow down' });

  const key = typeof q === 'string' ? searchKey(searchText(q) || q) : '';
  const started = performance.now();
  const found = await suggest(region, key);
  res.setHeader('Server-Timing', `search;dur=${(performance.now() - started).toFixed(1)}`);
  if (!key) return res.status(204).end();
  if (found.complete) res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
  return res.status(200).json(found);
}
