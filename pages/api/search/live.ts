import type { NextApiRequest, NextApiResponse } from 'next';
import { clientAddress, rateLimiter } from '../../../lib/rate-limit';
import { isValidRegion } from '../../../lib/regions';
import { liveResults } from '../../../lib/search-live';
import { searchKey } from '../../../lib/search-results';
import { tagged } from '../../../lib/call-source';

// Every uncached answer is a search plus a price check per card against a rate-limited key.
const allow = rateLimiter(12, 0.5);

/** AliExpress's answer for the search page, which is already showing our own records. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
  const { region } = req.query;
  const q = searchKey(typeof req.query.q === 'string' ? req.query.q : '', 200);
  if (typeof region !== 'string' || !isValidRegion(region) || !q) return res.status(400).json({ error: 'region and q' });
  if (!allow(clientAddress(req))) return res.status(429).json({ error: 'slow down' });

  const { checked, ...found } = await liveResults(region, q, { closest: true });
  if (found.ok && checked && found.products.length) res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).json(found);
}

export default tagged('search', handler);
