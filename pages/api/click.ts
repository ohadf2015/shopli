import type { NextApiRequest, NextApiResponse } from 'next';
import { parseClick, recordClick } from '../../lib/click-log';
import { dailyBudget } from '../../lib/discovery-beacon';
import { today } from '../../lib/discovery-learn';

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
    await recordClick(click);
  }
  return res.status(204).end();
}
