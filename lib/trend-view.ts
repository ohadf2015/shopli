/**
 * A trend page as it reads today: the stored listings with the newest price we recorded, whether that
 * price is a good one, and a pick that looks at both. Worked out on every render, because a live page's
 * listings are searched once a week while its prices are read daily.
 */
import { EU_DUTY_EUR } from './eu-duty';
import { pickable } from './trend-pick';
import { ordersPerDay, salesFrom, type TrendListing, type TrendPageBody } from './trend-page';
import { computeVerdict, type PricePoint, type Verdict } from './verdict';

/** A price read longer ago than this is not judged as today's. */
export const STALE_AFTER_DAYS = 2;
/** The price chart's window. */
const CHART_DAYS = 30;
/** A share of the price smaller than this is not worth a sentence. */
const MIN_DUTY_SHARE = 10;

export interface ListingCheck {
  verdict: Verdict;
  priceDay: string;
  stale: boolean;
}

export interface TrendView {
  body: TrendPageBody;
  /** By listing id. Null when our record could not be read: the page then says nothing about the prices. */
  checks: Record<string, ListingCheck> | null;
}

const DAY_MS = 86400000;
const isoDay = (iso: string) => new Date(iso).toISOString().slice(0, 10);

/** Lower is a better time to buy. A price we can't judge comes before one we know is high. */
const ORDER: Record<Verdict['kind'], number> = { good: 0, fair: 1, new: 2, mixed: 2, wait: 3 };
const turn = (c: ListingCheck) => (c.stale ? ORDER.new : ORDER[c.verdict.kind]);

/** True when the page may say "buy this one today". */
export const fairNow = (c: ListingCheck | undefined) => !!c && !c.stale && (c.verdict.kind === 'good' || c.verdict.kind === 'fair');

/** True when our record is long enough to judge at least one price on the page. */
export const anyJudged = (view: TrendView) => !!view.checks && Object.values(view.checks).some((c) => !c.stale && c.verdict.kind !== 'new');

export function trendView(stored: TrendPageBody, histories: Map<string, PricePoint[]> | null, today = new Date().toISOString().slice(0, 10)): TrendView {
  if (!histories) return { body: stored, checks: null };
  const checks: Record<string, ListingCheck> = {};
  const storedDay = isoDay(stored.checkedAt);
  const listings = stored.listings.map((l): TrendListing => {
    const history = histories.get(l.id) ?? [];
    const last = history[history.length - 1];
    const newer = last && last.day > storedDay ? last : null;
    const counted = history.filter((p): p is PricePoint & { volume: number } => p.volume !== null);
    const sales = salesFrom(counted.slice(-15));
    const price = newer ? newer.price : l.price;
    const priceDay = newer ? newer.day : storedDay;
    checks[l.id] = {
      verdict: computeVerdict({ priceNow: price, rating: l.rating, history }),
      priceDay,
      stale: (Date.parse(today) - Date.parse(priceDay)) / DAY_MS > STALE_AFTER_DAYS,
    };
    return { ...l, price, volume: Math.max(l.volume, counted[counted.length - 1]?.volume ?? 0), ...(sales.perDay == null ? {} : sales) };
  });
  const top = pickable(listings).sort((a, b) => turn(checks[a.id]) - turn(checks[b.id]))[0] || listings.find((l) => l.id === stored.topPickId) || null;
  const from = new Date(Date.parse(today) - CHART_DAYS * DAY_MS).toISOString().slice(0, 10);
  const record = (top ? histories.get(top.id) ?? [] : []).filter((p) => p.day >= from);
  return {
    body: {
      ...stored,
      listings: listings.sort((a, b) => Number(b === top) - Number(a === top) || turn(checks[a.id]) - turn(checks[b.id])),
      topPickId: top ? top.id : null,
      priceHistory: record.map(({ day, price }) => ({ day, price })),
      ordersPerDay: ordersPerDay(record.flatMap((p) => (p.volume === null ? [] : [{ day: p.day, volume: p.volume }]))),
    },
    checks,
  };
}

/** Where a price sits between the lowest and the highest we recorded, 0 to 100. */
export const barPosition = (low: number, high: number, price: number) =>
  high > low ? Math.round((100 * (Math.min(Math.max(price, low), high) - low)) / (high - low)) : 50;

/** Capital letters and three or more digits, like KM-2299: how sellers write a model. */
const MODEL = /\b([A-Z]{2,5})-?(\d{3,5}[A-Z]?)\b/g;

/** A model name that the titles of two or more listings share, as the first of them writes it. */
export function sharedModel(listings: Array<Pick<TrendListing, 'title'>>): string | null {
  const seen = new Map<string, { text: string; count: number }>();
  for (const { title } of listings) {
    const own = new Map([...title.matchAll(MODEL)].map((m) => [m[1] + m[2], m[0]]));
    for (const [model, text] of own) seen.set(model, { text: seen.get(model)?.text ?? text, count: (seen.get(model)?.count ?? 0) + 1 });
  }
  return [...seen.values()].find((m) => m.count > 1)?.text ?? null;
}

/** What the EU's flat duty adds to a price, in percent, when it is enough to matter. */
export function dutyShare(price: number): number | null {
  const pct = Math.round((100 * EU_DUTY_EUR) / price);
  return price > 0 && pct >= MIN_DUTY_SHARE ? pct : null;
}
