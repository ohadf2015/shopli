import type { NextApiRequest, NextApiResponse } from 'next';
import { searchAliExpress, withProductPageOffers } from '../../../lib/aliexpress';
import { offersChecked } from '../../../lib/cache';
import { filterQuality } from '../../../lib/quality';
import { rankByQuery } from '../../../lib/search-rank';
import { bySales } from '../../../lib/search-text';
import { agentBuyLink } from '../../../lib/agent';
import { tagged } from '../../../lib/call-source';
import { PRODUCT_LIMIT, overLimit, rateLimiter } from '../../../lib/rate-limit';

const allow = rateLimiter(PRODUCT_LIMIT.burst, PRODUCT_LIMIT.perSecond);

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (overLimit(allow, req, res, { success: false, products: [] })) return;
  const { q = '', region = 'eu', limit = '8' } = req.query;
  const pageSize = Math.min(parseInt(limit as string, 10) || 8, 10);

  if (!q) {
    return res.status(200).json({ success: false, error: 'Need q param', products: [] });
  }

  try {
    const found = rankByQuery(filterQuality(await searchAliExpress(q as string, region as string, pageSize * 3)).sort(bySales), q as string).slice(0, pageSize);
    const products = await withProductPageOffers(found, region as string, 3000);
    res.setHeader('Cache-Control', offersChecked(products) ? 's-maxage=300, stale-while-revalidate=600' : 's-maxage=30, must-revalidate');
    res.status(200).json({
      success: true,
      query: q,
      products: products.map((p) => ({ ...p, buyUrl: agentBuyLink(p.affiliateLink, p.id, region as string) })),
      total: products.length,
    });
  } catch (error: any) {
    res.status(200).json({ success: false, error: error.message, products: [] });
  }
}

export default tagged('api', handler);
