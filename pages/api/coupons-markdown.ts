import type { NextApiRequest, NextApiResponse } from 'next';
import { COUPONS_PATH } from '../../lib/coupon-view';
import { couponsMarkdown, liveCoupons } from '../../lib/coupons';
import { SITE_URL } from '../../lib/seo';

/** Markdown mirror of /il/coupons for answer engines. */
export default function handler(_req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Link', `<${SITE_URL}${COUPONS_PATH}>; rel="canonical"`);
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=3600');
  res.status(200).send(couponsMarkdown(liveCoupons('IL')));
}
