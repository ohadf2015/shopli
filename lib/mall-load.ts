import { waitUntil } from '@vercel/functions';
import { generatePromotionLinks, getProductsByIds, type SearchProduct } from './aliexpress';
import { capped } from './api-cache';
import { withEnglishNames } from './mall-names';
import { buildMallStock, mallTag, shopFor, type MallStock } from './mall-stock';
import { mallGallery, mallProductInfo, type MallProductInfo } from './mall-product';
import { isTrackedExit } from './out-link';
import { getPickCandidates, type Pick } from './picks';
import { getProductCopy, saveProductCopy } from './product-copy';
import { getRegion, type RegionCode } from './regions';
import { getProductReviews } from './review-store';
import { storedPage } from './stored-page';
import { getPriceHistory } from './trend-velocity';

const PRICE_LOOKUP_MS = 6000;
/** Products looked up for one mall: enough to fill six shops, two calls' worth of links. */
const POOL = 90;
const IDS_PER_CALL = 30;
const POOL_MS = 15 * 60_000;
const HISTORY_MS = 1500;
const REVIEWS_MS = 3000;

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

/** A product that can be in the mall today, as its product page has it. Asks AliExpress only for one nobody saved yet. */
async function listing(id: string, region: RegionCode, saved: Promise<SearchProduct | null>): Promise<SearchProduct | null> {
  const stored = await saved.catch(() => null);
  if (stored) return stored;
  const [live] = await getProductsByIds([id], region).catch(() => []);
  if (live) waitUntil(saveProductCopy(region, live));
  return live ?? null;
}

/** All photos of a product that can be in the mall today, its main one first. Null when it is not one of them. */
export async function mallPhotos(id: string, region: RegionCode): Promise<string[] | null> {
  const pick = (await mallPool(region)).find((p) => p.productId === id);
  if (!pick) return null;
  const found = await listing(id, region, getProductCopy(id, region));
  return found ? mallGallery(found) : [pick.imageUrl];
}

/** What the sheet of a product in the mall shows. Null when the product cannot be in the mall today. */
export async function loadMallProduct(id: string, region: RegionCode): Promise<MallProductInfo | null> {
  const pick = (await mallPool(region)).find((p) => p.productId === id);
  if (!pick) return null;
  const [product, history, reviews] = await Promise.all([
    listing(id, region, storedPage(id, region)),
    capped(getPriceHistory(id, region), [], HISTORY_MS),
    capped(getProductReviews(id, region, { timeoutMs: 2500 }), null, REVIEWS_MS),
  ]);
  if (!product) return null;
  const info = mallProductInfo({ ...product, price: pick.price }, { region, symbol: getRegion(region).currencySymbol, title: pick.title, history, reviews });
  // The shelf and the sheet name one price. The saved copy's date belongs to the saved copy's price.
  return Math.abs(product.price - pick.price) < 0.005 ? info : { ...info, checked: null };
}
