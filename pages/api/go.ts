import type { NextApiRequest, NextApiResponse } from 'next';
import { goTarget, goProductId, isBotUserAgent } from '../../lib/out-link';
import { generatePromotionLinks } from '../../lib/aliexpress';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const id = goProductId(req.query.id);
  const target = id ? null : goTarget(req.query.u);
  if (!id && !target) return res.status(400).send('Bad link');
  if (isBotUserAgent(req.headers['user-agent'])) return res.status(403).send('Not for crawlers');
  if (target) return res.redirect(302, target);

  // A saved item without a promotion link: ask for one, and fall back to the
  // plain item page so the shopper still lands on the product.
  const links = await generatePromotionLinks([id as string]).catch(() => new Map<string, string>());
  res.redirect(302, links.get(id as string) || `https://www.aliexpress.com/item/${id}.html`);
}
