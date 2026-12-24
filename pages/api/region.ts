import type { NextApiRequest, NextApiResponse } from 'next';
import { tagged } from '../../lib/call-source';
import { PRODUCT_LIMIT, overLimit, rateLimiter } from '../../lib/rate-limit';
import { matchInRegion } from '../../lib/region-match';
import { isValidRegion } from '../../lib/regions';

export const config = { maxDuration: 20 };

const allow = rateLimiter(PRODUCT_LIMIT.burst, PRODUCT_LIMIT.perSecond);

/** The region menu's link for a page the chosen region may not have: goes to that page or the closest one. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { to, from } = req.query;
  if (typeof to !== 'string' || !isValidRegion(to)) return res.status(400).json({ error: 'region' });
  if (overLimit(allow, req, res)) return;
  const dest = await matchInRegion(String(from ?? ''), to).catch((e) => {
    console.warn('region switch', to, String(e).slice(0, 200));
    return `/${to}`;
  });
  res.setHeader('Cache-Control', 'private, no-store');
  res.redirect(307, dest);
}

export default tagged('region', handler);
