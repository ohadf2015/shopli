import type { NextApiRequest, NextApiResponse } from 'next';
import { agentRegion } from '../../../lib/agent';
import { livePriceCheck } from '../../../lib/price-check-live';
import { productMarkdown } from '../../../lib/product-markdown';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const region = agentRegion(req.query.region);
  const id = String(req.query.id || '');
  const result = /^\d{10,20}$/.test(id) ? await livePriceCheck(id, region, { watch: false }) : null;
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
  res.status(200).send(productMarkdown(region, result.product, result.history));
}
