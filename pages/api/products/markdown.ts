import type { NextApiRequest, NextApiResponse } from 'next';
import { agentRegion } from '../../../lib/agent';
import { livePriceCheck } from '../../../lib/price-check-live';
import { productMarkdown } from '../../../lib/product-markdown';
import { getProductReviews } from '../../../lib/review-store';
import { storedPage } from '../../../lib/stored-page';
import { PRODUCT_LIMIT, overLimit, rateLimiter } from '../../../lib/rate-limit';
import { tagged } from '../../../lib/call-source';

const allow = rateLimiter(PRODUCT_LIMIT.burst, PRODUCT_LIMIT.perSecond);

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const region = agentRegion(req.query.region);
  const id = String(req.query.id || '');
  const valid = /^\d{10,20}$/.test(id);
  const stored = valid ? await storedPage(id, region) : null;
  // Only a product nobody saved has to be asked for.
  if (valid && !stored && overLimit(allow, req, res)) return;
  const [result, reviews] = valid
    ? await Promise.all([livePriceCheck(id, region, { watch: false, stored }), getProductReviews(id, region, { timeoutMs: 2500 }).catch(() => null)])
    : [null, null];
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (!result?.ok) {
    const why = result && 'message' in result ? result.message : 'Unknown product id.';
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    return res.status(404).send(`# Product not found\n\n${why}\n`);
  }
  res.setHeader('Link', `<${result.product.url.split('?')[0]}>; rel="canonical"`);
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=21600');
  res.status(200).send(productMarkdown(region, result.product, result.history, reviews, new Date(), stored?.pricedAt));
}

export default tagged('api', handler);
