import type { NextApiRequest, NextApiResponse } from 'next';
import { goTarget, goProductId, isBotUserAgent } from '../../lib/out-link';
import { generatePromotionLinks } from '../../lib/aliexpress';
import { recordOffsiteClick } from '../../lib/offsite-click';

function referrerHost(ref: string | undefined): string | null {
  try {
    return ref ? new URL(ref).host : null;
  } catch {
    return null;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const id = goProductId(req.query.id);
  const target = id ? null : goTarget(req.query.u);
  if (!id && !target) return res.status(400).send('Bad link');
  const ua = req.headers['user-agent'];
  if (isBotUserAgent(ua)) return res.status(403).send('Not for crawlers');

  // Clicks on our own pages are recorded by the page script; this catches links shared elsewhere.
  const refHost = referrerHost(req.headers.referer);
  if (refHost !== req.headers.host) {
    const src = typeof req.query.src === 'string' && /^[a-z]{2,20}$/.test(req.query.src) ? req.query.src : null;
    const region = typeof req.query.region === 'string' && /^[a-z]{2}$/.test(req.query.region) ? req.query.region : undefined;
    await recordOffsiteClick(
      { via: src || refHost || 'direct', productId: id || goProductId(req.query.pid) || undefined, region, linkHost: target ? new URL(target).hostname : 's.click.aliexpress.com' },
      ua as string
    );
  }

  if (target) return res.redirect(302, target);
  // A saved item without a promotion link: ask for one, and fall back to the
  // plain item page so the shopper still lands on the product.
  const links = await generatePromotionLinks([id as string]).catch(() => new Map<string, string>());
  res.redirect(302, links.get(id as string) || `https://www.aliexpress.com/item/${id}.html`);
}
