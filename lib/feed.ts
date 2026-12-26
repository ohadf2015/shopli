import { dedupePicks, rankPicks, PICK_WINDOW_DAYS } from './ranking';
import {
  BESTSELLER_MIN_PER_DAY,
  DROP_MIN_PCT,
  DROP_MIN_PER_DAY,
  type Pick,
} from './picks';
import { MIN_READINGS } from './verdict';
import { USD_TO_ILS_RATE } from './landed-cost';
import { feedCopy, type FeedChipId, type FeedCopy, type FeedNumbers } from './feed-copy';
import type { HomeCard } from './home-markdown';

/**
 * The home deal feed: one ranked pool per region, cut four ways by chips.
 *
 * Everything here is pure (no database, no network) so the cuts are testable.
 * The pool comes from lib/picks.ts candidates, the same measured products the
 * home rows and the picks API use, so a chip never shows a product the site
 * would not otherwise stand behind.
 */

export const FEED_CHIPS: FeedChipId[] = ['all', 'drops', 'fast', 'under', 'top'];

/** Cards rendered on the server, and the batch sizes a "Load more" press adds. */
export const FEED_FIRST = 12;
export const FEED_BATCH_MIN = 12;
export const FEED_BATCH_MAX = 24;

/** The published dozen keeps one product per category; the long feed allows a few. */
export const FEED_MAX_PER_CATEGORY = 3;

/** A chip with fewer matches than this is hidden rather than shown nearly empty. */
export const FEED_MIN_CHIP = 3;

/** "Under" is ten US dollars, in the region's own currency. */
export const FEED_UNDER_USD = 10;

/** Seller positive-feedback percentage from which a product counts as top rated. */
export const FEED_TOP_RATED_PCT = 97;

export const FEED_NUMBERS: FeedNumbers = {
  windowDays: PICK_WINDOW_DAYS,
  dropPct: DROP_MIN_PCT,
  topRatedPct: FEED_TOP_RATED_PCT,
};

export function isFeedChip(v: unknown): v is FeedChipId {
  return typeof v === 'string' && (FEED_CHIPS as string[]).includes(v);
}

/**
 * The budget in the region's currency. Dollar, euro and pound regions share the
 * round figure the rest of the site uses for English copy (see localCurrency in
 * lib/regions.ts); shekel regions convert at the customs rate the cost
 * calculator already uses, rounded down so nothing over ten dollars slips in.
 */
export function underLimit(currency: string, usdIls: number = USD_TO_ILS_RATE): number {
  return currency === 'ILS' ? Math.floor(FEED_UNDER_USD * usdIls) : FEED_UNDER_USD;
}

/** True when the product is a real drop under our own history, not just a cheap one. */
export function isRealDrop(p: Pick): boolean {
  if (p.reason === 'price_drop') return p.dropPct > 0;
  return (
    p.dropPct >= DROP_MIN_PCT &&
    p.recentPerDay >= DROP_MIN_PER_DAY &&
    (p.priceSeries?.length ?? 0) >= MIN_READINGS
  );
}

export function isSellingFast(p: Pick): boolean {
  return p.reason === 'surging' || p.recentPerDay >= BESTSELLER_MIN_PER_DAY;
}

/**
 * Every qualifying product, best first. The head is the published dozen, so the
 * feed opens on the same products as the rest of the home page; the tail keeps
 * the same duplicate rules but allows several products per category.
 */
export function buildFeedPool(candidates: Pick[]): Pick[] {
  if (!candidates.length) return [];
  const scored = [...candidates].sort((a, b) => b.score - a.score || a.productId.localeCompare(b.productId));
  const head = rankPicks(scored, { limit: FEED_FIRST });
  return dedupePicks(scored, { seed: head, maxPerCategory: FEED_MAX_PER_CATEGORY });
}

/** The pool cut for one chip, in the order that chip promises. */
export function cutPool(pool: Pick[], chip: FeedChipId, limitUnder: number): Pick[] {
  switch (chip) {
    case 'drops':
      return pool.filter(isRealDrop).sort((a, b) => b.dropPct - a.dropPct || a.productId.localeCompare(b.productId));
    case 'fast':
      return pool.filter(isSellingFast).sort((a, b) => b.recentPerDay - a.recentPerDay || a.productId.localeCompare(b.productId));
    case 'under':
      return pool.filter((p) => p.price > 0 && p.price < limitUnder);
    case 'top':
      return pool
        .filter((p) => p.rating >= FEED_TOP_RATED_PCT)
        .sort((a, b) => b.rating - a.rating || b.volume - a.volume || a.productId.localeCompare(b.productId));
    default:
      return pool;
  }
}

/** Which chips to show, with how many products each one has. */
export function chipCounts(pool: Pick[], limitUnder: number): Array<{ id: FeedChipId; count: number }> {
  return FEED_CHIPS.map((id) => ({ id, count: cutPool(pool, id, limitUnder).length })).filter(
    (c) => c.id === 'all' || c.count >= FEED_MIN_CHIP
  );
}

export interface FeedCard extends HomeCard {
  /** One small line under the price, e.g. "Lowest in 9 days". Only set from real readings. */
  note?: string;
}

/**
 * "Lowest in N days": the shown price is at or under every daily reading we
 * hold, it is under at least one of them, and we hold at least MIN_READINGS
 * readings (lib/verdict.ts), so a product we have barely watched, or one whose
 * price never moved, never gets the line.
 */
export function lowestReadings(price: number, series: number[] | undefined): number | null {
  if (!series || series.length < MIN_READINGS || !(price > 0)) return null;
  // A flat line is not a low: the price has to sit under at least one earlier reading.
  return price <= Math.min(...series) + 1e-9 && Math.max(...series) > price ? series.length : null;
}

/**
 * The homepage calls a deal a price under the product's own usual (median) price.
 * Unknown usual price means no such claim.
 */
export function underUsual(price: number, median: number | null | undefined): boolean {
  return typeof median === 'number' && median > 0 && price > 0 && price < median;
}

/** A pick as a card: same shape the home rows use, text in the region's language. */
export function toFeedCard(p: Pick, lang: string, sym: string, locale: string, stars: number): FeedCard {
  const t = feedCopy(lang);
  const nf = (n: number) => Math.round(n).toLocaleString(locale);
  const drop = isRealDrop(p);
  const usual = p.priceMedian ?? p.price;
  const series = p.priceSeries ?? [];
  const low = lowestReadings(p.price, series);
  const card: FeedCard = {
    productId: p.productId,
    title: p.title,
    imageUrl: p.imageUrl || '',
    ...(p.videoUrl ? { videoUrl: p.videoUrl } : {}),
    price: p.price,
    why: drop ? t.usually(`${sym}${usual.toFixed(2)}`) : t.soldDay(nf(p.recentPerDay), Math.round(p.recentPerDay)),
    // A surging pick gets no stamp: "N× more orders" never said what it was measured against.
    badge: drop ? `−${p.dropPct}%` : p.reason === 'surging' ? '' : t.bestSeller,
    tone: drop ? 'drop' : 'hot',
    stars,
    category: p.category,
    ...(drop && p.priceMedian ? { usual: p.priceMedian } : {}),
    ...(low ? { note: t.lowest(low) } : {}),
    underUsual: underUsual(p.price, p.priceMedian),
    ...(p.priceMedian ? { median: p.priceMedian } : {}),
  };
  return card;
}

/**
 * A card's badge was measured against the snapshot price; re-measure it against
 * the live price the card now shows, and drop it when it is no longer a drop.
 * Same rule as honestDrop in lib/home-props.ts, but it keeps the card's note
 * honest too: the "lowest" line goes when the live price is above the lowest reading.
 */
export function settleCard(card: FeedCard, series: number[] | undefined, t: FeedCopy): FeedCard | null {
  let out: FeedCard = card;
  if (card.tone === 'drop' && card.usual && card.usual > 0) {
    const pct = Math.round((1 - card.price / card.usual) * 100);
    if (pct < DROP_MIN_PCT) return null;
    out = { ...out, badge: `−${pct}%` };
  }
  if (out.note) {
    const low = lowestReadings(out.price, series);
    const { note: _drop, ...rest } = out;
    out = low ? { ...rest, note: t.lowest(low) } : rest;
  }
  // The live price can move a card across its usual price, so decide again on the price shown.
  if (out.underUsual !== undefined) {
    const median = card.median ?? card.usual;
    out = { ...out, underUsual: median != null ? underUsual(out.price, median) : out.underUsual && out.price <= card.price };
  }
  return out;
}
