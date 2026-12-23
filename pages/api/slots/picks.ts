import type { NextApiRequest, NextApiResponse } from 'next';
import { slotFor, slotServesRegion } from '../../../lib/partner-slots';
import { slotCards } from '../../../lib/partner-slots-live';
import { tagged } from '../../../lib/call-source';

/**
 * GET /api/slots/picks?slot=imposketch_lobby&region=us: the product cards a partner
 * app shows in its Shopli slot, one per topic. Picked fresh on every call, so the
 * partner should not cache the answer.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'GET') return res.status(405).end();
  const slot = slotFor(req.query.slot);
  const region = req.query.region;
  if (!slot || !slotServesRegion(slot, region)) return res.status(400).json({ cards: [] });
  const cards = await slotCards(slot, region).catch(() => []);
  return res.status(200).json({ cards });
}

export default tagged('slots', handler);
