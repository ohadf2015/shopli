import { generatePromotionLinks, getProductsByIds } from './aliexpress';
import { withEnglishNames } from './mall-names';
import { buildMallStock, mallTag, shopFor, type MallStock } from './mall-stock';
import { isTrackedExit } from './out-link';
import { getPickCandidates, type Pick } from './picks';
import type { RegionCode } from './regions';

const PRICE_LOOKUP_MS = 6000;
/** Products looked up for one mall: enough to fill six shops, two calls' worth of links. */
const POOL = 90;
const IDS_PER_CALL = 30;
const POOL_MS = 15 * 60_000;

export interface MallDay extends MallStock {
  /** The day of the newest order count and price behind the shelves, YYYY-MM-DD. */
  asOf: string;
}

/** Today's price on the product page, or none when the lookup failed or took too long. */
async function livePrices(ids: string[], region: RegionCode): Promise<Map<string, number>> {
  const prices = new Map<string, number>();
  const calls = [];
  for (let i = 0; i < ids.length; i += IDS_PER_CALL) {
    const some = ids.slice(i, i + IDS_PER_CALL);
    calls.push(
      getProductsByIds(some, region, { offerOnly: true, asOnPage: true, atMost: IDS_PER_CALL })
        .then((found) => found.forEach((f) => f.price > 0 && prices.set(String(f.id), f.price)))
        .catch(() => undefined)
    );
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([Promise.all(calls), new Promise((done) => { timer = setTimeout(done, PRICE_LOOKUP_MS); })]);
  clearTimeout(timer);
  return prices;
}

const pools = new Map<string, { at: number; pool: Promise<Pick[]> }>();

/**
 * The candidates the shelves are chosen from, with a picture for each. Read once per
 * instance and quarter hour: opening the mall asks for forty photos at the same moment.
 */
export function mallPool(region: RegionCode, now = Date.now()): Promise<Pick[]> {
  const held = pools.get(region);
  if (held && now - held.at < POOL_MS) return held.pool;
  const pool = getPickCandidates(region, { sellerTitles: true }).then(async (all) => {
    const named = await withEnglishNames(region, all.filter((p) => mallTag(p)));
    const usable = named.filter((p) => shopFor(p.title)).slice(0, POOL);
    if (!usable.length) pools.delete(region);
    return usable;
  });
  pools.set(region, { at: now, pool });
  return pool;
}

export async function loadMall(region: RegionCode): Promise<MallDay> {
  const pool = await mallPool(region);
  const ids = pool.map((p) => p.productId);
  const [links, prices] = await Promise.all([generatePromotionLinks(ids), livePrices(ids, region)]);
  const linked = new Set(ids.filter((id) => isTrackedExit(links.get(id))));
  const priced = pool.map((p) => ({ ...p, price: prices.get(p.productId) ?? p.price }));
  return { ...buildMallStock(priced, linked, region), asOf: pool.map((p) => p.asOf).sort().pop() ?? '' };
}
