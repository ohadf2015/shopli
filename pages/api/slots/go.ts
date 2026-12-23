import type { NextApiRequest, NextApiResponse } from 'next';
import { isBotUserAgent } from '../../../lib/out-link';
import { countryCode } from '../../../lib/click-log';
import { dailyBudget } from '../../../lib/discovery-beacon';
import { today } from '../../../lib/discovery-learn';
import { SLOT_COOKIE, SLOT_COOKIE_DAYS, landingPath, parseSlotEvent } from '../../../lib/partner-slots';
import { recordSlotEvent } from '../../../lib/partner-slots-live';
import { tagged } from '../../../lib/call-source';

const budget = dailyBudget(50);

/**
 * GET /api/slots/go?s=&t=&p=&r=: a click on a partner app's card. Counts the click,
 * remembers the slot for a week so a purchase can be credited to it, and opens the
 * product page.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const e = parseSlotEvent(req.query);
  if (!e) return res.redirect(302, '/');
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  if (!isBotUserAgent(req.headers['user-agent']) && budget.left(ip, today())) {
    budget.spend(ip, 1);
    await recordSlotEvent(e, countryCode(req.headers['x-vercel-ip-country']) || 'XX', true);
  }
  res.setHeader('Set-Cookie', `${SLOT_COOKIE}=${e.slot.id}; Path=/; Max-Age=${SLOT_COOKIE_DAYS * 86400}; SameSite=Lax; Secure; HttpOnly`);
  return res.redirect(302, landingPath(e.slot, e.topic, e.productId, e.region));
}

export default tagged('slots', handler);
