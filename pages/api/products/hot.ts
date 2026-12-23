import type { NextApiRequest, NextApiResponse } from 'next';
import { searchAliExpress } from '../../../lib/aliexpress';
import { tagged } from '../../../lib/call-source';
import { PRODUCT_LIMIT, overLimit, rateLimiter } from '../../../lib/rate-limit';

const allow = rateLimiter(PRODUCT_LIMIT.burst, PRODUCT_LIMIT.perSecond);

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (overLimit(allow, req, res, { success: false, products: [] })) return;
  const { region = 'eu', limit = '8' } = req.query;
  const pageSize = Math.min(parseInt(limit as string, 10) || 8, 10);

  try {
    const products = await searchAliExpress('phone screen protector', region as string, pageSize);
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(200).json({ success: true, products, total: products.length });
  } catch (error: any) {
    res.status(200).json({ success: false, error: error.message, products: [] });
  }
}

export default tagged('api', handler);
