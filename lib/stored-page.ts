import type { SearchProduct } from './aliexpress';
import { capped } from './api-cache';
import { buyCopy } from './buy-copy';
import { getHebrewTitles } from './hebrew-titles';
import { COPY_RENEW_DAYS, readCopy } from './product-copy';
import { REPRICE_AFTER_HOURS } from './price-refresh';
import { isPriceFresh } from './recommend';
import { markViewed, storedFirst } from './wanted-prices';

const HOUR_MS = 3600_000;
/** The longest the CDN keeps handing out a rendered product page (PRICE_PAGE_CACHE). */
const PAGE_CACHE_MS = 70 * 60_000;

/**
 * The saved copy a product page is built from, without asking AliExpress. A view of one whose price or
 * content is due for another read marks it for the sweeps. Null when nobody saved it or it could not be read.
 */
export async function storedPage(id: string, region: string, now = Date.now()): Promise<SearchProduct | null> {
  if (!storedFirst()) return null;
  const copy = await readCopy(id, region);
  if (!copy) return null;
  const { product, savedAt } = copy;
  const older = (at: string | undefined, ms: number) => !at || now - Date.parse(at) > ms;
  if (older(product.pricedAt, REPRICE_AFTER_HOURS * HOUR_MS) || older(savedAt, COPY_RENEW_DAYS * 24 * HOUR_MS)) markViewed(region, id);
  if (region !== 'il') return product;
  const title = (await capped(getHebrewTitles([id]), new Map<string, string>(), 1500)).get(id);
  return title && title !== product.title ? { ...product, title, originalTitle: product.originalTitle ?? product.title } : product;
}

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The day a stored price was read, when that was too long ago to call it current. */
export const oldPriceDay = (pricedAt: string | undefined, now = Date.now()): string | null =>
  pricedAt && !isPriceFresh(pricedAt, now) ? pricedAt.slice(0, 10) : null;

/** Says when a stored price was read. "Today" and "yesterday" only if they stay true for as long as the page is cached. */
export function priceCheckedLine(pricedAt: string | undefined, lang: string, now = Date.now()): string | null {
  if (!pricedAt) return null;
  const copy = buyCopy(lang);
  const read = Date.parse(pricedAt);
  if (day(read) === day(now + PAGE_CACHE_MS)) return copy.checkedToday;
  if (isPriceFresh(pricedAt, now) && day(now) === day(now + PAGE_CACHE_MS) && day(read + 24 * HOUR_MS) === day(now)) return copy.checkedYesterday;
  const date = new Date(pricedAt).toLocaleDateString(lang === 'he' ? 'he-IL' : lang, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return `${copy.lastChecked}${lang === 'he' ? '' : ' '}${date}`;
}
