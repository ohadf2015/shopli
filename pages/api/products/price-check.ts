import type { NextApiRequest, NextApiResponse } from 'next';
import { agentRegion } from '../../../lib/agent';
import { allowOwnOrigins } from '../../../lib/price-check-origin';
import { livePriceCheck } from '../../../lib/price-check-live';
import { tagged } from '../../../lib/call-source';
import { PRODUCT_LIMIT, overLimit, rateLimiter } from '../../../lib/rate-limit';

const allow = rateLimiter(PRODUCT_LIMIT.burst, PRODUCT_LIMIT.perSecond);

async function handler(req: NextApiRequest, res: NextApiResponse) {
  allowOwnOrigins(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  if (overLimit(allow, req, res, { ok: false })) return;
  const region = agentRegion(req.query.region);
  const result = await livePriceCheck(req.query.product ?? req.query.url ?? req.query.id, region, { watch: req.query.watch !== '0', eitherNumber: true });
  res.setHeader('Cache-Control', result.ok && !result.historyUnavailable ? 's-maxage=1800, stale-while-revalidate=3600' : 'no-store');
  res.status(result.ok ? 200 : 'error' in result && result.error === 'not_found' ? 404 : 400).json({ region, ...result });
}

export default tagged('api', handler);
