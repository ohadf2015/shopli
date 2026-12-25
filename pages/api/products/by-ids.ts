import type { NextApiRequest, NextApiResponse } from 'next';
import { checkOffers, getProductsByIds } from '../../../lib/aliexpress';
import { parseCompareIds } from '../../../lib/product-compare';
import { isPricedCountry } from '../../../lib/visitor-region';
import { REGIONS } from '../../../lib/regions';
import { tagged } from '../../../lib/call-source';
import { PRODUCT_LIMIT, overLimit, rateLimiter } from '../../../lib/rate-limit';

const allow = rateLimiter(PRODUCT_LIMIT.burst, PRODUCT_LIMIT.perSecond);

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed', products: [] });
  }

  if (overLimit(allow, req, res, { success: false, products: [] })) return;
  const { ids = '', region = 'eu', country, offer } = req.query;
  // Refused rather than ignored: the answer would be another country's price under this one's name.
  if (country !== undefined && !(isPricedCountry(country) && REGIONS[String(region)]?.currency === 'EUR')) {
    return res.status(400).json({ success: false, error: 'Unknown country', products: [] });
  }
  const productIds = parseCompareIds(ids as string);

  if (productIds.length === 0) {
    return res.status(200).json({
      success: false,
      error: 'Need ids query param (comma-separated product IDs, 2–4 products)',
      products: [],
    });
  }

  try {
    const products = country !== undefined || offer === '1'
      ? await checkOffers(productIds, region as string, country as string | undefined)
      : await getProductsByIds(productIds, region as string, { throwOnFailure: true, asOnPage: true });
    // Some found and some missing may be a refused lookup; none found is a real "not sold here".
    const partial = products.length > 0 && products.length < productIds.length;
    res.setHeader('Cache-Control', partial ? 'no-store' : 's-maxage=300, stale-while-revalidate=600');
    res.status(200).json({
      success: true,
      ids: productIds,
      products,
      total: products.length,
    });
  } catch (error: any) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      success: false,
      error: error?.message || 'Failed to fetch products',
      products: [],
    });
  }
}

export default tagged('card', handler);
