import type { NextApiRequest, NextApiResponse } from 'next';
import { isValidRegion } from '../../lib/regions';
import { isFeedChip } from '../../lib/feed';
import { clampBatch, loadFeedPage } from '../../lib/feed-load';
import { PRICE_PAGE_CACHE } from '../../lib/cache';
import { tagged } from '../../lib/call-source';
import { OWN_DATA_LIMIT, overLimit, rateLimiter } from '../../lib/rate-limit';

const allow = rateLimiter(OWN_DATA_LIMIT.burst, OWN_DATA_LIMIT.perSecond);

/**
 * One batch of the home deal feed, for the "Load more" button and chip changes.
 *
 *   /api/feed?region=il&chip=drops&offset=12&count=12
 *
 * The same cards the page renders on the server (lib/feed-load.ts), so a batch
 * is cached at the edge like the page is: every visitor asking for the same
 * chip and offset shares one answer. A batch that could not be priced is kept
 * for seconds only, so a bad moment upstream does not freeze at the CDN.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (overLimit(allow, req, res, { success: false, cards: [], next: null })) return;
  const region = String(req.query.region || '').toLowerCase();
  const chip = String(req.query.chip || 'all');
  if (!isValidRegion(region) || !isFeedChip(chip)) {
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    return res.status(400).json({ success: false, error: 'bad region or chip', cards: [], next: null });
  }
  const offset = Math.min(Math.max(parseInt(String(req.query.offset || '0'), 10) || 0, 0), 500);
  const count = clampBatch(parseInt(String(req.query.count || '12'), 10));

  try {
    const page = await loadFeedPage(region, chip, offset, count);
    const keep = page.checked && page.cards.length > 0;
    const cacheControl = keep ? PRICE_PAGE_CACHE : 'public, s-maxage=30, must-revalidate';
    res.setHeader('Cache-Control', cacheControl);
    res.setHeader('Vercel-CDN-Cache-Control', cacheControl);
    return res.status(200).json({ success: true, region, ...page });
  } catch {
    res.setHeader('Cache-Control', 'public, s-maxage=15');
    return res.status(200).json({ success: false, error: 'feed unavailable', cards: [], next: null });
  }
}

export default tagged('feed', handler);
