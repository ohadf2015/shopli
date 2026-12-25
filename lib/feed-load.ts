import { getRegion, localCurrency, type RegionCode } from './regions';
import { getPickCandidates, type Pick } from './picks';
import { getReviewsBatch } from './review-store';
import { getProductsByIds } from './aliexpress';
import { pricedLikeProductPage } from './home-props';
import { feedCopy, type FeedChipId } from './feed-copy';
import {
  FEED_BATCH_MAX,
  FEED_BATCH_MIN,
  FEED_FIRST,
  buildFeedPool,
  chipCounts,
  cutPool,
  settleCard,
  toFeedCard,
  underLimit,
  type FeedCard,
} from './feed';

/**
 * The server half of the home deal feed: build the pool once, slice it for a
 * chip, price the slice the way a product page would. Used by the home page's
 * first render and by /api/feed for "Load more", so both show the same cards.
 */

const POOL_TTL_MS = 5 * 60 * 1000;
const PRICE_TTL_MS = 5 * 60 * 1000;
const PRICE_DEADLINE_MS = 2500;

const pools = new Map<string, { at: number; value: Promise<Pick[]> }>();

/** The ranked pool for a region, held for a few minutes per server instance. */
export function getFeedPool(region: string): Promise<Pick[]> {
  const hit = pools.get(region);
  if (hit && Date.now() - hit.at < POOL_TTL_MS) return hit.value;
  const value = getPickCandidates(region)
    .then(buildFeedPool)
    .then((pool) => {
      // Empty is also what a failed read returns, so it is asked for again.
      if (!pool.length) pools.delete(region);
      return pool;
    })
    .catch(() => {
      pools.delete(region);
      return [] as Pick[];
    });
  pools.set(region, { at: Date.now(), value });
  return value;
}

const prices = new Map<string, { at: number; price: number }>();

/** The price on a product's own page, remembered briefly so a chip switch does not re-ask. */
export async function offerPrice(id: string, region: string): Promise<number | undefined> {
  const key = `${region}:${id}`;
  const hit = prices.get(key);
  if (hit && Date.now() - hit.at < PRICE_TTL_MS) return hit.price;
  const found = await getProductsByIds([id], region, { offerOnly: true, asOnPage: true }).then((res) => res.find((f) => String(f.id) === id)?.price);
  if (typeof found === 'number' && found > 0) {
    if (prices.size > 2000) prices.clear();
    prices.set(key, { at: Date.now(), price: found });
  }
  return found;
}

export interface FeedMeta {
  chips: Array<{ id: FeedChipId; count: number }>;
  /** Budget in the region's currency, for the "Under" chip. */
  underLimit: number;
  /** The same budget as the chip prints it, e.g. "₪33" or "€10". */
  underAmount: string;
  total: number;
}

export interface FeedPage {
  chip: FeedChipId;
  cards: FeedCard[];
  /** Offset to ask for next, or null when the chip has nothing more. */
  next: number | null;
  /** Products in this chip, before live prices drop any. */
  total: number;
  /** False when too few live prices came back to trust the card prices. */
  checked: boolean;
}

export function clampBatch(n: number): number {
  if (!Number.isFinite(n)) return FEED_BATCH_MIN;
  return Math.min(FEED_BATCH_MAX, Math.max(FEED_BATCH_MIN, Math.floor(n)));
}

export function formatAmount(amount: number, region: string): string {
  const cfg = getRegion(region);
  try {
    return new Intl.NumberFormat(cfg.locale.replace('en-EU', 'en-IE'), {
      style: 'currency',
      currency: cfg.currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${cfg.currencySymbol}${amount}`;
  }
}

export async function loadFeedMeta(region: RegionCode | string): Promise<FeedMeta> {
  const cfg = getRegion(region);
  const pool = await getFeedPool(region);
  const limit = underLimit(cfg.currency);
  return { chips: chipCounts(pool, limit), underLimit: limit, underAmount: formatAmount(limit, region), total: pool.length };
}

/**
 * One slice of one chip, priced like the product page. `known` carries prices
 * the caller already checked this render, so they are not asked for twice.
 */
export async function loadFeedPage(
  region: RegionCode | string,
  chip: FeedChipId,
  offset: number,
  count: number,
  { known = new Map<string, number>(), deadlineMs = PRICE_DEADLINE_MS }: { known?: Map<string, number>; deadlineMs?: number } = {}
): Promise<FeedPage> {
  const cfg = getRegion(region);
  const pool = await getFeedPool(region);
  const limit = underLimit(cfg.currency);
  const cut = cutPool(pool, chip, limit);
  const start = Math.max(0, Math.floor(offset) || 0);
  const slice = cut.slice(start, start + count);
  const end = start + slice.length;
  const next = end < cut.length ? end : null;
  if (!slice.length) return { chip, cards: [], next, total: cut.length, checked: true };

  const reviews = await getReviewsBatch(region, slice.map((p) => p.productId)).catch(() => ({} as Record<string, any>));
  const sym = cfg.currencySymbol;
  const raw = slice.map((p) => {
    const card = toFeedCard(p, cfg.lang, sym, cfg.locale, reviews[p.productId]?.averageStars ?? (p.rating || 0) / 20);
    return { ...card, title: localCurrency(card.title, region) };
  });
  const series = new Map(slice.map((p) => [p.productId, p.priceSeries]));

  const priced = await pricedLikeProductPage(
    region as RegionCode,
    raw,
    (id, r) => (known.has(id) ? Promise.resolve(known.get(id)) : offerPrice(id, r)),
    deadlineMs
  );
  const t = feedCopy(cfg.lang);
  const cards: FeedCard[] = [];
  priced.cards.forEach((c, i) => {
    // When enough prices came back to trust them, a card without one is left out,
    // so a card never shows a price its product page would contradict.
    if (priced.checked && !priced.verified[i]) return;
    const settled = settleCard(c as FeedCard, series.get(c.productId), t);
    if (!settled) return;
    if (chip === 'under' && settled.price >= limit) return;
    cards.push(settled);
  });
  return { chip, cards, next, total: cut.length, checked: priced.checked };
}

export { FEED_FIRST };
