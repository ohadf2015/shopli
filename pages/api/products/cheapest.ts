import type { NextApiRequest, NextApiResponse } from 'next';
import { findCheapestListing } from '../../../lib/duplicates-live';
import { isValidRegion } from '../../../lib/regions';

export const config = { maxDuration: 20 };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id, region } = req.query;
  if (typeof id !== 'string' || !/^\d{8,20}$/.test(id) || typeof region !== 'string' || !isValidRegion(region)) {
    return res.status(400).json({ ok: false });
  }
  try {
    const result = await findCheapestListing(id, region);
    if (!result) return res.status(200).json({ ok: false });
    // "No duplicates" is retried sooner: AliExpress search results vary between calls.
    res.setHeader('Cache-Control', `public, s-maxage=${result.matches ? 3600 : 600}`);
    return res.status(200).json({ ok: true, ...result });
  } catch (e: any) {
    console.warn('[cheapest]', id, region, e?.message || e);
    return res.status(502).json({ ok: false });
  }
}
