import { passesQualityGate } from './quality';
import { PRICE_FRESH_MS } from './recommend';
import { MISPRICED_FROM, MISPRICED_UNTIL, priceDropProof, type PricePoint } from './verdict';
import { readPriceHistories } from './trend-velocity';
import { ensureFeedProductsTable } from './feed-store';
import { PICK_WINDOW_DAYS, dedupePicks, rankPicks, scoreTerms, type PickReason } from './ranking';
import { boostsFor, type Learned } from './discovery-learn';
import { withHebrewTitles } from './hebrew-titles';
import { recentAndUsualRate } from './daily-rate';

/**
 * "What's actually interesting today", computed from our own history.
 *
 * The old answer was a hardcoded weekday rotation in scripts/telegram-daily.js:
 * Monday meant content-creator, Tuesday meant balcony-garden, forever, whatever
 * the market was doing. Nothing about it was a fact about products.
 *
 * We already snapshot every catalogue product's lifetime order count and price
 * once a day (lib/trend-velocity.ts, /api/cron/trend-snapshot). Measured
 * 2026-08-15 on 30 days of history for region il: 763 of 831 products have two
 * or more readings, 223 are selling right now, 44 are at least 10% below their
 * own median price, and 22 are selling at more than double their own recent
 * rate. That is a real, first-party answer to "what is moving", and none of it
 * depends on our own traffic.
 *
 * Three reasons a product is interesting, in priority order:
 *   surging     — selling far faster this week than it has been
 *   price_drop  — cheaper than its OWN median, which is the only honest
 *                 discount signal available; AliExpress "discounts" are quoted
 *                 against a list price the seller can set to anything. It has
 *                 to pass the product page's own rule (priceDropProof)
 *   bestseller  — simply selling a lot, every day
 *
 * Deterministic: same snapshots in, same ranking out, ties broken by product id.
 * No sampling, no shuffling, no model in the loop, unless a caller passes learned click boosts (only the homepage does, see lib/discovery-learn.ts).
 *
 * This file is the measurement half — reading snapshots, deciding what counts
 * as a mover. The scoring and ordering half lives in lib/ranking.ts, which is
 * pure and database-free so a browser can re-run it over the inputs we publish
 * and check the order it was served (/api/products/picks?verify=1).
 */

// Only the two the existing callers use. Everything else — rankPicks,
// RANKING_SPEC, verifyRanking — is imported from lib/ranking directly, because
// reaching them through this file drags feed-store, and with it the Neon
// driver, into whatever bundle does the reaching.
export { dedupePicks, diversifyPicks } from './ranking';
export type { PickReason, ScoreInput, ScoreTerms } from './ranking';

export interface PickSnapshot {
  productId: string;
  seenOn: string;
  volume: number;
  price: number | null;
}

export interface PickMetrics {
  productId: string;
  /** Median one-day change in order count across the window. */
  perDay: number;
  /** Median of the last 3 one-day changes. */
  recentPerDay: number;
  /** recentPerDay / perDay. 1 means steady; 3 means selling triple its usual rate. */
  surge: number;
  spanDays: number;
  priceNow: number | null;
  priceMedian: number | null;
  /** Earlier price from priceDropProof (lib/verdict.ts), so homepage cards and product pages show the same "was" price. */
  wasPrice?: number | null;
  /**
   * Percent below its own median price. Negative means it got more expensive.
   * From DROP_MIN_PCT up it is a claim, so it is 0, and the usual price unknown,
   * when our record does not back a drop.
   */
  dropPct: number;
  /** Date (YYYY-MM-DD) of the most recent snapshot behind these numbers. */
  asOf: string;
  /** Recorded daily prices, oldest first: the line the home hero draws. */
  priceSeries?: number[];
}

export interface Pick extends PickMetrics {
  title: string;
  price: number;
  currency: string;
  imageUrl: string;
  videoUrl?: string;
  rating: number;
  volume: number;
  /** The collection or trend label this product was swept under. */
  category: string;
  reason: PickReason;
  score: number;
}

/** A product needs this many units/day before "surging" means anything. */
export const SURGE_MIN_PER_DAY = 3;
const SURGE_RATIO = 2;
/**
 * A "price drop" has to be a real move, not rounding noise: under 10% off its
 * own median the badge reads as a discount the shopper cannot actually see.
 * Exported so the rail chips and the reason gate can never drift apart.
 */
export const DROP_MIN_PCT = 10;

/**
 * A discount on something nobody buys is not a deal, it is a clearance shelf.
 * Measured on live picks, this was letting through a sunscreen selling 0/day
 * and a ₪98 bath-bomb set at 5/day purely because the price moved.
 */
export const DROP_MIN_PER_DAY = 3;

/** "Best seller" has to mean something; 1 unit a day is not a best seller. */
export const BESTSELLER_MIN_PER_DAY = 10;

/**
 * Picks are the showcase — the Telegram post, the game, the rails — so they
 * clear a higher bar than the catalogue floor (lib/quality.ts, 90%). Measured
 * over 395 live products, 65% of the catalogue is 94%+, which is far more than
 * a dozen picks needs.
 */
const PICK_MIN_RATE = 94;

function measure(snaps: PickSnapshot[]): PickMetrics | null {
  const sorted = [...snaps].sort((a, b) => a.seenOn.localeCompare(b.seenOn));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const days = Math.max(1, Math.round((Date.parse(last.seenOn) - Date.parse(first.seenOn)) / 86400000));

  const rates = recentAndUsualRate(sorted.map((s) => ({ day: s.seenOn, volume: s.volume })));
  if (!rates) return null;
  const perDay = Math.max(0, rates.usual);
  const recentPerDay = Math.max(0, rates.recent);

  const prices = sorted.map((s) => s.price).filter((p): p is number => typeof p === 'number' && p > 0).sort((a, b) => a - b);
  // True median, averaging the middle pair on an even count. With only two
  // readings the naive version returns the higher one, which turns a price rise
  // into "no change" instead of a rise.
  const mid = prices.length >> 1;
  const priceMedian = prices.length
    ? (prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2)
    : null;
  const priceNow = typeof last.price === 'number' && last.price > 0 ? last.price : null;
  const dropPct = priceMedian && priceNow ? Math.round((1 - priceNow / priceMedian) * 100) : 0;

  return {
    productId: last.productId,
    perDay,
    recentPerDay,
    surge: perDay > 0 ? recentPerDay / perDay : 0,
    spanDays: days,
    priceNow,
    priceMedian,
    dropPct,
    asOf: last.seenOn,
    priceSeries: sorted.map((s) => s.price).filter((p): p is number => typeof p === 'number' && p > 0),
  };
}

/** True when the price looks low enough to call a drop, so its record is worth reading. */
export function looksDropped(snaps: PickSnapshot[]): boolean {
  return (measure(snaps)?.dropPct ?? 0) >= DROP_MIN_PCT;
}

/**
 * Collapse one product's snapshots into the numbers a pick is judged on.
 * `history` is its longer price record, when at hand; the snapshots themselves otherwise.
 * Pure, so the thresholds are testable without a database.
 */
export function aggregateSnapshots(snaps: PickSnapshot[], history?: PricePoint[]): PickMetrics | null {
  const m = measure(snaps);
  if (!m || m.dropPct < DROP_MIN_PCT) return m;
  const record = history ?? snaps.map((s) => ({ day: s.seenOn, price: s.price ?? 0, volume: null }));
  const proof = priceDropProof({ priceNow: m.priceNow!, history: record, today: m.asOf });
  return proof ? { ...m, wasPrice: proof.wasPrice, dropPct: proof.pct } : { ...m, dropPct: 0, priceMedian: null };
}

export function pickReason(m: PickMetrics): PickReason | null {
  if (m.recentPerDay >= SURGE_MIN_PER_DAY && m.surge >= SURGE_RATIO) return 'surging';
  if (m.dropPct >= DROP_MIN_PCT && m.recentPerDay >= DROP_MIN_PER_DAY) return 'price_drop';
  if (m.perDay >= BESTSELLER_MIN_PER_DAY) return 'bestseller';
  return null;
}

/**
 * How interesting, 0-100ish. The terms and their weights live in
 * lib/ranking.ts, which is what the client re-runs.
 */
export function scorePick(m: PickMetrics, rating: number, volume: number): number {
  return scoreTerms({ ...m, rating, volume }).total;
}

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

/**
 * Every product that qualifies as a pick today, scored, best first — before
 * de-duplication and diversification pick the published dozen.
 *
 * This is the disclosed input to the ranking: /api/products/picks?verify=1
 * serves it so a client can re-run rankPicks() over it and confirm the order it
 * was given.
 *
 * Reads only our own tables — no AliExpress call — so this is safe to hit from
 * a cron, an API route and a page render alike. Fails open: with no database
 * the caller gets [] and falls back to whatever it showed before.
 */
export async function getPickCandidates(...args: Parameters<typeof readPickCandidates>): Promise<Pick[]> {
  return readPickCandidates(...args).catch(() => []);
}

/** The same list for a job that must tell a failed read from a day without picks: it throws. */
export async function readPickCandidates(
  region: string,
  { windowDays = PICK_WINDOW_DAYS, reason, sellerTitles = false }: { windowDays?: number; reason?: PickReason; sellerTitles?: boolean } = {}
): Promise<Pick[]> {
  const sql = db();
  if (!sql) throw new Error('no database for picks');
  // feed_products.rating was added after that table shipped; without this the
  // SELECT below fails on a database that has not run a sweep since.
  if (!(await ensureFeedProductsTable(sql))) throw new Error('picks table not reachable');

  const rows: Array<Record<string, any>> = await sql`
    SELECT s.product_id, s.seen_on, s.volume,
           CASE WHEN ${region}::text = 'us' OR s.seen_on < ${MISPRICED_FROM}::date OR s.seen_on >= ${MISPRICED_UNTIL}::date THEN s.price END AS price,
           CASE WHEN GREATEST(f.updated_at, f.priced_at) > now() - make_interval(secs => ${PRICE_FRESH_MS / 1000}) THEN f.price END AS price_now,
           f.title, f.currency, f.image_url, f.rating, f.product_type, f.video_url
    FROM product_volume_snapshots s
    JOIN feed_products f ON f.product_id = s.product_id AND f.region = s.region
    WHERE s.region = ${region}
      AND s.seen_on >= CURRENT_DATE - ${windowDays}::int
    ORDER BY s.product_id, s.seen_on ASC`;

  const byProduct = new Map<string, { snaps: PickSnapshot[]; meta: Record<string, any> }>();
  for (const r of rows) {
    const id = String(r.product_id);
    if (!byProduct.has(id)) byProduct.set(id, { snaps: [], meta: r });
    byProduct.get(id)!.snaps.push({
      productId: id,
      seenOn: new Date(r.seen_on).toISOString().slice(0, 10),
      volume: Number(r.volume),
      price: r.price == null ? null : Number(r.price),
    });
  }

  for (const { snaps, meta } of byProduct.values()) snaps[snaps.length - 1].price ??= Number(meta.price_now) || null;
  // The same record the product page reads, so a list never calls a drop what its page does not.
  const dropped = [...byProduct].filter(([, { snaps }]) => looksDropped(snaps)).map(([id]) => id);
  const histories = await readPriceHistories(sql, dropped, region);

  const picks: Pick[] = [];
  for (const [id, { snaps, meta }] of byProduct) {
    const m = aggregateSnapshots(snaps, histories?.get(id));
    if (!m) continue;
    const rating = Number(meta.rating || 0);
    const volume = snaps[snaps.length - 1].volume;
    // Quality first: a surging product nobody should buy is not a good pick.
    if (!passesQualityGate({ rating, volume })) continue;
    // And picks clear the higher showcase bar, not just the catalogue floor.
    // A rating of 0 means the sweep has not rated it yet, not that it is bad.
    if (rating > 0 && rating < PICK_MIN_RATE) continue;
    const why = pickReason(m);
    if (!why) continue;
    if (reason && why !== reason) continue;
    picks.push({
      ...m,
      title: String(meta.title || ''),
      price: m.priceNow ?? 0,
      currency: String(meta.currency || ''),
      imageUrl: String(meta.image_url || ''),
      ...(meta.video_url ? { videoUrl: String(meta.video_url) } : {}),
      rating,
      volume,
      category: String(meta.product_type || ''),
      reason: why,
      score: scorePick(m, rating, volume),
    });
  }

  const usable = picks
    .filter((p) => p.title && p.imageUrl && p.price > 0)
    .sort((a, b) => b.score - a.score || a.productId.localeCompare(b.productId));
  return sellerTitles ? usable : withHebrewTitles(region, usable, (p) => p.productId);
}

/** Today's published picks for a region, best first. */
export async function getPicks(
  region: string,
  {
    limit = 12,
    windowDays = PICK_WINDOW_DAYS,
    reason,
    learned,
    maxPerCategory,
  }: { limit?: number; windowDays?: number; reason?: PickReason; learned?: Promise<Learned | null>; maxPerCategory?: number } = {}
): Promise<Pick[]> {
  const [candidates, model] = await Promise.all([getPickCandidates(region, { windowDays, reason }), learned ?? null]);
  return rankPicks(candidates, { limit, reason, boosts: boostsFor(model, candidates), maxPerCategory });
}

/** Past the one-per-category list, which a small region uses up in days, it takes the other unsent candidates. */
export function channelPicks(candidates: Pick[], sent: Set<string>, count: number, pool = 60): Pick[] {
  const picks = rankPicks(candidates, { limit: pool }).filter((p) => !sent.has(p.productId)).slice(0, count);
  if (picks.length === count) return picks;
  const had = candidates.filter((p) => sent.has(p.productId));
  return dedupePicks(candidates, { seed: [...had, ...picks], maxPerCategory: Infinity, limit: had.length + count }).slice(had.length);
}

/**
 * Two decoys around the real price.
 *
 * The first version always returned {0.42x, 1x, 2.1x} and rotated the order,
 * which meant the answer was ALWAYS the middle number when sorted — sort the
 * three, take the median, win every round without looking at the product. The
 * shape of the spread now varies too: sometimes both decoys are above the real
 * price, sometimes both below, sometimes either side.
 *
 * Derived from the product id rather than a random number, so today's game is
 * the same for everyone and the server and client render identically.
 */
export function buildPriceOptions(price: number, productId: string): number[] {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const seed = [...productId].reduce((a, ch) => a + ch.charCodeAt(0), 0);

  const shapes: Array<[number, number]> = [
    [0.42, 2.1],   // one either side
    [1.55, 2.4],   // both above — the real price is the cheapest option
    [0.34, 0.62],  // both below — the real price is the dearest option
  ];
  const [a, b] = shapes[seed % shapes.length];

  const opts = [price, round2(Math.max(0.5, price * a)), round2(Math.max(0.5, price * b))];
  // Rounding can collide on cheap items (0.5 floor, or two multipliers landing
  // on the same cent). A duplicate option would give the answer away.
  for (let i = 1; i < opts.length; i++) {
    while (opts.slice(0, i).includes(opts[i])) opts[i] = round2(opts[i] + 0.5);
  }

  const shift = Math.floor(seed / shapes.length) % opts.length;
  return [...opts.slice(shift), ...opts.slice(0, shift)];
}
