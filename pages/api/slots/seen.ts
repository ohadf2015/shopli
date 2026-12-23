import type { NextApiRequest, NextApiResponse } from 'next';
import { isBotUserAgent } from '../../../lib/out-link';
import { countryCode } from '../../../lib/click-log';
import { dailyBudget } from '../../../lib/discovery-beacon';
import { today } from '../../../lib/discovery-learn';
import { parseSlotEvent } from '../../../lib/partner-slots';
import { recordSlotEvent } from '../../../lib/partner-slots-live';
import { tagged } from '../../../lib/call-source';

const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const budget = dailyBudget(200);

/** GET /api/slots/seen?s=&t=&p=&r=: a 1x1 image a partner app's card loads, counting one view of that card. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Content-Type', 'image/gif');
  const e = parseSlotEvent(req.query);
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  if (e && !isBotUserAgent(req.headers['user-agent']) && budget.left(ip, today())) {
    budget.spend(ip, 1);
    await recordSlotEvent(e, countryCode(req.headers['x-vercel-ip-country']) || 'XX', false);
  }
  return res.status(200).send(PIXEL);
}

export default tagged('slots', handler);
