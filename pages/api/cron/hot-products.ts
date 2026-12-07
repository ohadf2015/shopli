import type { NextApiRequest, NextApiResponse } from 'next';
import { hotProducts } from '../../../lib/aliexpress';
import { authorized } from '../../../lib/admin-auth';
import { passesFeaturedGate } from '../../../lib/quality';
import { recordVolumes } from '../../../lib/trend-velocity';
import { recordFeedProducts } from '../../../lib/feed-store';
import { DEFAULT_GOOGLE_CATEGORY, GmcFeedItem } from '../../../lib/gmc-feed';
import { ALL_REGIONS } from '../../../lib/regions';

const PAGES = 3;

/**
 * Daily read of AliExpress's hot-products list per country. The keyword sweep
 * only sees what our collections search for; this adds the products selling
 * well that nobody searched for. Each gets a daily order-count reading, so
 * fastestRisers can rank it once it has two days, and a feed row, so its page
 * is listed. `?dry=1` reports without saving.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const dry = req.query.dry === '1';
  const out: Record<string, { fetched: number; kept: number; recorded: number; top: string[] }> = {};

  await Promise.all(
    ALL_REGIONS.map(async ({ code }) => {
      const pages = await Promise.all(Array.from({ length: PAGES }, (_, i) => hotProducts(code, i + 1).catch(() => [])));
      const all = pages.flat();
      const kept = Array.from(new Map(all.filter(passesFeaturedGate).map((p) => [p.id, p])).values());
      let recorded = 0;
      if (!dry && kept.length) {
        recorded = await recordVolumes(code, kept.map((p) => ({ id: p.id, volume: p.volume, price: p.price })));
        const feed: GmcFeedItem[] = kept
          .filter((p) => p.title && p.price > 0 && p.imageUrl)
          .map((p) => ({
            id: p.id,
            title: p.title,
            description: p.title,
            price: p.price,
            currency: p.currency,
            imageUrl: p.imageUrl,
            brand: p.shopName || 'AliExpress',
            productType: p.category || 'AliExpress',
            googleCategory: DEFAULT_GOOGLE_CATEGORY,
            volume: p.volume,
            rating: p.rating,
            videoUrl: p.videoUrl,
          }));
        await recordFeedProducts(code, feed);
      }
      out[code] = { fetched: all.length, kept: kept.length, recorded, top: kept.slice(0, 3).map((p) => `${p.volume} ${p.title.slice(0, 50)}`) };
    })
  );
  console.warn('hot-products', JSON.stringify(out));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ dry, regions: out });
}
