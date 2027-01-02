/**
 * Trend pages: one page per product type that is selling faster or being
 * searched for right now, built from what our own crons recorded (daily price
 * and order readings, buyer reviews) rather than written by a model. The
 * popcorn pens page is the hand-made original; this is the same shape,
 * generated for every topic the trend radar or the assistant landings name.
 *
 * Everything in this file is pure so the gates and the cadence can be tested.
 * The database side is lib/trend-page-store.ts, the live lookups are
 * lib/trend-page-build.ts and the daily run is /api/cron/trend-pages.
 */
import { medianDailyRate, type DayVolume } from './daily-rate';
import { GO_PATH } from './out-link';
import { GEO_REGION, MIN_UNITS_PER_DAY } from './trend-radar';

export type TrendPageStatus = 'live' | 'held' | 'retired';

/** Where a topic came from, kept on the page for the admin view. */
export type TrendSource = 'tiktok' | 'assistant-landing' | 'radar' | 'radar-buyers';

export interface TrendReview {
  averageStars: number;
  ratingCount: number;
  writtenCount: number;
  histogram: Record<1 | 2 | 3 | 4 | 5, number>;
  /** A buyer's own words, copied as written: one from a 4 or 5 star review, one from 3 stars or fewer. */
  praise: string | null;
  complaint: string | null;
  photos: string[];
}

export interface TrendListing {
  id: string;
  title: string;
  price: number;
  currency: string;
  imageUrl: string;
  /** Our /api/go redirect. */
  affiliateLink: string;
  /** Lifetime orders AliExpress reports. */
  volume: number;
  /** Positive feedback rate, 0-100. */
  rating: number;
  videoUrl?: string;
  /** Units a day by our own readings (median of the daily changes), null until there are enough. */
  perDay: number | null;
  /** Days between our first and last reading of the listing. */
  trackedDays: number;
  reviews: TrendReview | null;
}

export interface TrendPageBody {
  topic: string;
  /** The product type in the page's language, as a shopper writes it. */
  name: string;
  region: string;
  listings: TrendListing[];
  topPickId: string | null;
  /** Daily price of the top pick, oldest first. */
  priceHistory: Array<{ day: string; price: number }>;
  /** Units sold per day of the top pick, by consecutive readings. */
  ordersPerDay: Array<{ day: string; units: number }>;
  checkedAt: string;
  source: TrendSource;
  /** The listing rules (MATCH_VERSION in lib/topic-match.ts) the listings were chosen by. */
  match?: number;
}

/** At least this many listings, each naming the topic and passing the featured gate. */
export const MIN_LISTINGS = 3;
export const MAX_LISTINGS = 8;
/** A page carries a number nobody else has only once our readings span a week. */
export const MIN_TRACKED_DAYS = 7;
/**
 * A topic rising on TikTok goes live before our week of readings, when its listings already
 * carry this many lifetime orders. The page prints no sales rate until readings exist.
 */
export const FAST_LANE_MIN_ORDERS = 1000;
/** Sales-rate copy needs readings spanning this many days. */
export const MIN_RATE_DAYS = 3;
/** New indexable pages per region: per day, and per rolling week. */
export const MAX_NEW_PER_DAY = 2;
export const MAX_NEW_PER_WEEK = 10;
/** Live pages are re-read this often. */
export const REFRESH_DAYS = 7;
/** A held page that has not passed in this long is dropped. */
export const HOLD_MAX_DAYS = 30;
/** Two pages sharing more than this share of listings are the same page. */
export const MAX_OVERLAP = 0.5;

const DAY_MS = 86400000;

/** English, lower case, hyphenated; accents folded. Non-Latin topics get a stable hash so the URL stays ASCII. */
export function trendSlug(topic: string): string {
  const s = topic
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  if (s.length >= 3) return s;
  let h = 0;
  for (const ch of topic) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return `trend-${h.toString(36)}`;
}

/** "led strip lights" -> "LED Strip Lights" is not ours to guess, so only the first letter of each word changes. */
export const titleCase = (s: string) => s.replace(/(^|\s)(\p{L})/gu, (_, sp, c) => sp + c.toUpperCase());

/** Days between the first and last reading. */
export function trackedDays(readings: DayVolume[]): number {
  if (readings.length < 2) return 0;
  const days = readings.map((r) => Date.parse(r.day)).sort((a, b) => a - b);
  return Math.round((days[days.length - 1] - days[0]) / DAY_MS);
}

/** Units sold between consecutive readings at most three days apart, as a per-day figure on the later day. */
export function ordersPerDay(readings: DayVolume[]): Array<{ day: string; units: number }> {
  const sorted = [...readings].sort((a, b) => a.day.localeCompare(b.day));
  const out: Array<{ day: string; units: number }> = [];
  for (let i = 1; i < sorted.length; i++) {
    const days = Math.round((Date.parse(sorted[i].day) - Date.parse(sorted[i - 1].day)) / DAY_MS);
    if (days < 1 || days > 3) continue;
    out.push({ day: sorted[i].day, units: Math.max(0, Math.round((sorted[i].volume - sorted[i - 1].volume) / days)) });
  }
  return out;
}

/** Our per-day rate and tracked span for one listing's readings. */
export function salesFrom(readings: DayVolume[]): { perDay: number | null; trackedDays: number } {
  const rate = medianDailyRate(readings);
  return { perDay: rate == null ? null : Math.max(0, Math.round(rate * 10) / 10), trackedDays: trackedDays(readings) };
}

/** The href every buy button on a trend page uses. Always our redirect, never the raw AliExpress link. */
export const trendBuyHref = (l: Pick<TrendListing, 'id'>) =>
  `${GO_PATH}?id=${encodeURIComponent(l.id)}`;

const HEBREW = /[\u05D0-\u05EA]/;
const LATIN = /[A-Za-z]/;

/**
 * A product-type name a page can print in its heading: short, plain words,
 * and in the page's script. Hebrew pages carry no Latin words, the others no Hebrew.
 */
export function localNameOk(name: string, lang: string): boolean {
  const n = (name || '').trim();
  if (n.length < 2 || n.length > 40 || n.split(/\s+/).length > 5) return false;
  if (/[<>{}"`|\\/:;!?*#@]/.test(n) || /\d{3,}/.test(n)) return false;
  if (lang === 'he') return HEBREW.test(n) && !LATIN.test(n);
  if (lang === 'ru') return /[\u0400-\u04FF]/.test(n) && !HEBREW.test(n);
  return LATIN.test(n) && !HEBREW.test(n) && !/[\u0400-\u04FF]/.test(n);
}

/** Share of the smaller page's listings that the other page also lists. */
export function overlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const sb = new Set(b);
  return a.filter((x) => sb.has(x)).length / Math.min(a.length, b.length);
}

/**
 * Why a page may not go live yet. Empty means it passes.
 * `others` are the region's live pages, compared for near-duplicates.
 */
export function gateProblems(body: TrendPageBody, lang: string, others: Array<{ slug: string; topic: string; ids: string[] }> = []): string[] {
  const out: string[] = [];
  const ls = body.listings;
  if (ls.length < MIN_LISTINGS) out.push(`listings: ${ls.length} of ${MIN_LISTINGS}`);
  if (!body.topPickId || !ls.some((l) => l.id === body.topPickId)) out.push('top-pick: no well rated listing with enough orders');
  const measured = ls.filter((l) => l.perDay != null && l.trackedDays >= MIN_TRACKED_DAYS);
  if (!measured.length && !fastLane(body)) out.push(`tracked: no listing with ${MIN_TRACKED_DAYS} days of our own readings`);
  const perDay = measured.reduce((n, l) => n + (l.perDay || 0), 0);
  if (measured.length && perDay < MIN_UNITS_PER_DAY) out.push(`selling: ${perDay} a day across the listings, under ${MIN_UNITS_PER_DAY}`);
  if (!localNameOk(body.name, lang)) out.push('name: no product-type name in the page language');
  if (ls.some((l) => !trendBuyHref(l).startsWith(GO_PATH))) out.push('buy-link: a buy link would leave without our redirect');
  if (ls.some((l) => !(l.price > 0) || !l.imageUrl)) out.push('listing: a listing has no price or photo');
  const ids = ls.map((l) => l.id);
  for (const o of others) {
    if (o.topic === body.topic) continue;
    if (overlap(ids, o.ids) > MAX_OVERLAP) out.push(`duplicate: shares most listings with ${o.slug}`);
  }
  return out;
}

const NOT_A_PRODUCT = new Set(['electric hair']);

/**
 * Why a held page may not go live on its topic alone: the topic has left the region's keyword list,
 * or the list could not be read (`null`). Live pages are exempt, unless the topic names no product.
 */
export function topicProblems(status: TrendPageStatus, topic: string, listed: Set<string> | null): string[] {
  if (NOT_A_PRODUCT.has(topic)) return ['keyword: the topic does not name a product'];
  if (status !== 'held') return [];
  if (!listed) return ['keyword: the keyword list could not be read'];
  return listed.has(topic) ? [] : ['keyword: the topic is no longer on the keyword list'];
}

/** A TikTok topic whose listings AliExpress already reports as selling may skip the week of readings. */
export const fastLane = (body: TrendPageBody) =>
  body.source === 'tiktok' && body.listings.reduce((n, l) => n + (l.volume || 0), 0) >= FAST_LANE_MIN_ORDERS;

/** A listing's sales rate is printed only once our readings span a few days. */
export const rateShown = (l: Pick<TrendListing, 'perDay' | 'trackedDays'>) => l.perDay != null && l.perDay > 0 && l.trackedDays >= MIN_RATE_DAYS;

export interface StoredTrendPageLike {
  status: TrendPageStatus;
  createdOn: string;
  liveOn: string | null;
  refreshedOn: string;
}

/**
 * What a re-check does with a page. A live page stays up whatever it fails, with the
 * reasons kept for the admin view; only a topic that names no product takes it down
 * (its URL redirects to the hub). A held page that passes goes live when the region
 * still has room today and this week; one that keeps failing is dropped after
 * HOLD_MAX_DAYS.
 */
export function nextStatus(
  page: StoredTrendPageLike,
  problems: string[],
  room: { today: number; week: number },
  today: string
): TrendPageStatus {
  if (page.status === 'retired') return 'retired';
  if (page.status === 'live') return problems.some((p) => p.startsWith('keyword')) ? 'retired' : 'live';
  if (!problems.length && room.today > 0 && room.week > 0) return 'live';
  const age = (Date.parse(today) - Date.parse(page.createdOn)) / DAY_MS;
  return age >= HOLD_MAX_DAYS ? 'retired' : 'held';
}

/**
 * True for a page that came down because not one listing was found. A refused AliExpress call used to
 * read the same way, so such a page is checked again like a held one until HOLD_MAX_DAYS after it was made.
 */
export function mayReturn(page: StoredTrendPageLike & { problems: string[] }, today: string): boolean {
  return page.status === 'retired' && !!page.liveOn && page.problems.some((p) => p.startsWith('listings: 0 of'))
    && (Date.parse(today) - Date.parse(page.createdOn)) / DAY_MS < HOLD_MAX_DAYS;
}

/** Room left for new indexable pages, from the days pages in the region went live. */
export function roomLeft(liveOn: Array<string | null>, today: string): { today: number; week: number } {
  const t = Date.parse(today);
  const days = liveOn.filter((d): d is string => !!d).map((d) => (t - Date.parse(d)) / DAY_MS);
  return {
    today: MAX_NEW_PER_DAY - days.filter((d) => d < 1).length,
    week: MAX_NEW_PER_WEEK - days.filter((d) => d < 7).length,
  };
}

/**
 * What a live page shows after a re-read: the new listings, however few, or the ones it had when
 * not one right listing was found, so the page is never empty.
 */
export function keptBody(prev: TrendPageBody, next: TrendPageBody): { body: TrendPageBody; problems: string[] } {
  if (next.listings.length) return { body: next, problems: [] };
  return { body: { ...prev, match: next.match }, problems: ['match: no listing found that is the product itself'] };
}

/** A live page is due a re-read after REFRESH_DAYS; a held one every day. */
export function isDue(page: StoredTrendPageLike, today: string): boolean {
  if (page.status === 'retired') return false;
  const age = (Date.parse(today) - Date.parse(page.refreshedOn)) / DAY_MS;
  return page.status === 'live' ? age >= REFRESH_DAYS : age >= 1;
}

export interface Candidate {
  topic: string;
  source: TrendSource;
  score: number;
}

/**
 * Topics to build next, best first: products rising in recent TikTok videos, what assistants already send people to,
 * then what the radar sees rising, then topics that only have buyers. Topics a
 * hand-written guide covers, or that already have a page, are skipped.
 */
export function orderCandidates(input: {
  tiktok?: string[];
  landed: string[];
  radar: Array<{ topic: string; score: number; action: 'write' | 'refresh' | 'watch' }>;
  taken: Set<string>;
  covered: (topic: string) => boolean;
}): Candidate[] {
  const seen = new Set<string>();
  const out: Candidate[] = [];
  const add = (topic: string, source: TrendSource, score: number) => {
    const t = topic.trim().toLowerCase();
    const slug = trendSlug(t);
    if (!t || seen.has(slug) || input.taken.has(slug) || input.covered(t)) return;
    seen.add(slug);
    out.push({ topic: t, source, score });
  };
  (input.tiktok ?? []).forEach((t, i) => add(t, 'tiktok', 200 - i));
  input.landed.forEach((t, i) => add(t, 'assistant-landing', 100 - i));
  for (const r of [...input.radar].filter((r) => r.action === 'write').sort((a, b) => b.score - a.score)) add(r.topic, 'radar', r.score);
  for (const r of [...input.radar].filter((r) => r.action === 'watch').sort((a, b) => b.score - a.score)) add(r.topic, 'radar-buyers', r.score);
  return out;
}

/** The facts a page's FAQ answers from. Every number is one we recorded. */
export function pageFacts(body: TrendPageBody) {
  const priced = body.listings.filter((l) => l.price > 0).sort((a, b) => a.price - b.price);
  const mostOrdered = body.listings.filter((l) => l.volume > 0).sort((a, b) => b.volume - a.volume)[0] || null;
  const best = [...body.listings].filter(rateShown).sort((a, b) => (b.perDay || 0) - (a.perDay || 0))[0] || null;
  return {
    min: priced[0]?.price ?? 0,
    max: priced[priced.length - 1]?.price ?? 0,
    cheapest: priced[0] || null,
    mostOrdered,
    count: body.listings.length,
    bestSeller: best && best.perDay ? { title: best.title, perDay: best.perDay } : null,
    top: body.listings.find((l) => l.id === body.topPickId) || null,
  };
}

/** Up to `n` other pages, starting after this one and wrapping round, so every page gets linked and not only the first few. */
export function nextPages<T extends { slug: string }>(pages: T[], slug: string, n = 8): T[] {
  const i = pages.findIndex((p) => p.slug === slug);
  return [...pages.slice(i + 1), ...pages.slice(0, Math.max(i, 0))].slice(0, n);
}

/** Regions the daily run builds pages for: the ones the trend radar scans. */
export const TREND_REGIONS = Object.values(GEO_REGION);
export const isTrendRegion = (region: string) => TREND_REGIONS.includes(region);
