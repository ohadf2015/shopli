import type { NextApiRequest, NextApiResponse } from 'next';
import { parseClick, recordClick } from '../../lib/click-log';
import { dailyBudget } from '../../lib/discovery-beacon';
import { today } from '../../lib/discovery-learn';
import { watchProduct } from '../../lib/trend-velocity';
import { isValidRegion } from '../../lib/regions';
import { capped } from '../../lib/api-cache';
import { slotFromCookie } from '../../lib/partner-slots';

export const config = { api: { bodyParser: { sizeLimit: '2kb' } } };

const budget = dailyBudget(100);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const site = req.headers['sec-fetch-site'];
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const click = parseClick(req.body, req.headers['user-agent'], req.headers['x-vercel-ip-country']);
  if (click && (!site || site === 'same-origin') && budget.left(ip, today())) {
    budget.spend(ip, 1);
    const via = slotFromCookie(req.cookies);
    if (via) click.via = via;
    const region = /^\/([a-z]{2})\/product\//.exec(click.path)?.[1];
    await Promise.all([
      recordClick(click),
      click.placement !== 'selftest' && region && isValidRegion(region) && capped(watchProduct(region, { id: click.productId }), false, 2000),
    ]);
  }
  return res.status(204).end();
}
