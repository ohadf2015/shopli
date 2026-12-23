import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { getPromoProducts, hotProducts, type SearchProduct } from '../../../lib/aliexpress';
import { FEATURED_POOLS, sweepCategories } from '../../../lib/hot-sweep';
import { authorized } from '../../../lib/admin-auth';
import { passesFeaturedGate } from '../../../lib/quality';
import { recordVolumes } from '../../../lib/trend-velocity';
import { recordFeedProducts } from '../../../lib/feed-store';
import { DEFAULT_GOOGLE_CATEGORY, GmcFeedItem } from '../../../lib/gmc-feed';
import { ALL_REGIONS } from '../../../lib/regions';
import { cronRoute } from '../../../lib/cron-lease';

const PAGES = 3;

/**
 * Daily read of AliExpress's hot-products list per country. The keyword sweep
 * only sees what our collections search for; this adds the products selling
 * well that nobody searched for. Each gets a daily order-count reading, so
 * fastestRisers can rank it once it has two days, and a feed row, so its page
 * is listed. The same goes for the featured promo pools (Hot Product, Best
 * Seller, weekly deals, New Arrival) and for the hot list inside the categories
 * those pools are busiest in, a few categories a day in turn (lib/hot-sweep.ts).
 * `?dry=1` reports without saving.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const dry = req.query.dry === '1';
  const out: Record<string, { fetched: number; kept: number; recorded: number; top: string[]; pools: number; categories: string[] }> = {};
  const day = Math.floor(Date.now() / 86400000);

  await Promise.all(
    ALL_REGIONS.map(async ({ code }) => {
      const pages = await Promise.all(Array.from({ length: PAGES }, (_, i) => hotProducts(code, i + 1).catch(() => [] as SearchProduct[])));
      const pools = (await Promise.all(FEATURED_POOLS.map((name) => getPromoProducts(name, code, 50, 1).catch(() => [])))).flat();
      const categories = sweepCategories(pools, day);
      const inCategories = await Promise.all(categories.map((c) => hotProducts(code, 1, 50, c).catch(() => [] as SearchProduct[])));
      const all = [...pages.flat(), ...pools, ...inCategories.flat()];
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
      out[code] = { fetched: all.length, kept: kept.length, recorded, pools: pools.length, categories, top: kept.slice(0, 3).map((p) => `${p.volume} ${p.title.slice(0, 50)}`) };
    })
  );
  console.warn('hot-products', JSON.stringify(out));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ dry, regions: out });
}

export default cronRoute('hot-products', sweepRoute('hot-products', handler));
