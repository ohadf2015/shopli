/**
 * "Is this a good buy?" — the one question a Shopli product page answers.
 *
 * Built only from facts we hold ourselves: the price we recorded for this
 * product every day (product_volume_snapshots), its order count over the same
 * days, and the buyer rating AliExpress reports. No list price, no seller
 * "discount", which a seller can set to anything. A "price drop" is claimed
 * only against a price we recorded ourselves (priceDropProof).
 *
 * Pure and deterministic so it can be unit-tested and so the same inputs always
 * give the same verdict.
 */

export interface PricePoint {
  /** YYYY-MM-DD */
  day: string;
  price: number;
  /** Total orders that day; null for a day only the price was read (lib/swept-prices.ts). */
  volume: number | null;
}

export type VerdictKind = 'good' | 'fair' | 'wait' | 'mixed' | 'new';

export interface Verdict {
  kind: VerdictKind;
  /** Today's price compared with its own median over the window, in percent (negative = cheaper). */
  vsMedianPct: number | null;
  median: number | null;
  low: number | null;
  high: number | null;
  /** True when today's price is under its usual and the lowest we have recorded in the window (within 1%). */
  isLowest: boolean;
  /** Orders per day over the most recent stretch of readings, when we can tell. */
  perDay: number | null;
  readings: number;
  spanDays: number;
}

// First day of readings that count toward the sitemap's minimum and the November sale report.
export const PRICE_SERIES_START = '2026-11-18';

/**
 * Days whose recorded prices were the US price in every region, so outside the US they were not what buyers
 * paid. Readings before and after agree with the AliExpress page; `MISPRICED_UNTIL` itself is good.
 */
export const MISPRICED_FROM = '2026-11-18';
export const MISPRICED_UNTIL = '2026-12-15';

/** Fewer readings than this and the price story is too thin to judge. */
export const MIN_READINGS = 5;
/** Buyer rating (0–100 positive feedback) under which we warn rather than recommend. */
export const MIXED_RATING = 88;
/** A real move, not rounding noise. */
export const GOOD_BELOW_PCT = -10;
export const WAIT_ABOVE_PCT = 10;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

export function computeVerdict(input: {
  priceNow: number;
  rating: number;
  history: PricePoint[];
}): Verdict {
  const history = [...input.history]
    .filter((p) => p.price > 0 && /^\d{4}-\d{2}-\d{2}$/.test(p.day))
    .sort((a, b) => a.day.localeCompare(b.day));
  const prices = history.map((p) => p.price);
  const readings = history.length;
  const spanDays = readings > 1 ? daysBetween(history[0].day, history[readings - 1].day) : 0;

  // Orders/day from the last ~7 days of readings: what is selling now, not in August.
  let perDay: number | null = null;
  const counted = history.filter((p): p is PricePoint & { volume: number } => p.volume !== null);
  if (counted.length > 1) {
    const last = counted[counted.length - 1];
    const from = [...counted].reverse().find((p) => daysBetween(p.day, last.day) >= 3 && daysBetween(p.day, last.day) <= 10)
      || counted[0];
    const d = daysBetween(from.day, last.day);
    if (d > 0 && last.volume >= from.volume) perDay = Math.round((last.volume - from.volume) / d);
  }

  if (readings < MIN_READINGS) {
    return { kind: 'new', vsMedianPct: null, median: null, low: null, high: null, isLowest: false, perDay, readings, spanDays };
  }

  const med = median(prices);
  const low = Math.min(...prices, input.priceNow);
  const high = Math.max(...prices, input.priceNow);
  const vsMedianPct = Math.round(((input.priceNow - med) / med) * 100);
  const isLowest = input.priceNow < med && input.priceNow <= Math.min(...prices) * 1.01;

  let kind: VerdictKind;
  if (input.rating > 0 && input.rating < MIXED_RATING) kind = 'mixed';
  else if (vsMedianPct <= GOOD_BELOW_PCT || isLowest) kind = 'good';
  else if (vsMedianPct >= WAIT_ABOVE_PCT) kind = 'wait';
  else kind = 'fair';

  return { kind, vsMedianPct, median: med, low, high, isLowest, perDay, readings, spanDays };
}

export interface DropProof {
  /** The earlier price, as we recorded it. */
  wasPrice: number;
  /** First and last day we recorded it. */
  fromDay: string;
  wasDay: string;
  /** How many daily readings sat at that price. */
  seen: number;
  /** Percent below wasPrice today. */
  pct: number;
}

/** A drop smaller than this is noise, not a deal. */
export const DROP_MIN_PCT = 8;
/** Prices this close count as the same price: exchange-rate jitter, not a change. */
export const SAME_PRICE_BAND = 0.02;

/**
 * Proof of a real price drop: today's price is at least DROP_MIN_PCT under a
 * price we recorded on two or more separate days (a single odd reading proves
 * nothing) and under its own median. Of the qualifying earlier prices, the most
 * recent one wins, so "was" is what the buyer would have paid lately, not an old
 * spike. Null when we can't back it, and the page then claims no drop.
 */
export function priceDropProof(input: { priceNow: number; history: PricePoint[] }): DropProof | null {
  const h = input.history
    .filter((p) => p.price > 0 && /^\d{4}-\d{2}-\d{2}$/.test(p.day))
    .sort((a, b) => a.day.localeCompare(b.day));
  if (h.length < MIN_READINGS || !(input.priceNow > 0)) return null;
  if (input.priceNow >= median(h.map((p) => p.price)) * 0.97) return null;

  let best: DropProof | null = null;
  for (const c of h) {
    const near = h.filter((p) => Math.abs(p.price - c.price) <= c.price * SAME_PRICE_BAND);
    if (near.length < 2) continue;
    const wasPrice = median(near.map((p) => p.price));
    const pct = Math.round(((wasPrice - input.priceNow) / wasPrice) * 100);
    if (pct < DROP_MIN_PCT) continue;
    const wasDay = near[near.length - 1].day;
    if (!best || wasDay > best.wasDay || (wasDay === best.wasDay && pct > best.pct)) {
      best = { wasPrice, fromDay: near[0].day, wasDay, seen: near.length, pct };
    }
  }
  return best;
}

/**
 * Sparkline for a fixed-size SVG, oldest left, spaced by day. Readings more
 * than `maxGapDays` apart are NOT joined by a solid line: a month without data
 * would otherwise draw as a smooth slide that never happened. Each run of
 * consecutive readings is one solid segment; the jumps between runs come back
 * separately so the chart can draw them dashed.
 */
export function sparklineSegments(
  history: PricePoint[],
  priceNow: number,
  w: number,
  h: number,
  pad = 4,
  maxGapDays = 3
): { solid: string[]; gaps: string[] } {
  const pts = [...history].filter((p) => p.price > 0).sort((a, b) => a.day.localeCompare(b.day));
  if (pts.length < 2) return { solid: [], gaps: [] };
  const first = Date.parse(pts[0].day);
  const span = Math.max(1, Date.parse(pts[pts.length - 1].day) - first);
  const all = [...pts.map((p) => p.price), priceNow];
  // A floor of 20% of the price keeps a 1% wobble from drawing as a cliff.
  const min = Math.min(...all);
  const max = Math.max(...all);
  const range = Math.max(max - min, ((max + min) / 2) * 0.2) || 1;
  const lo = (max + min) / 2 - range / 2;
  const xy = (p: PricePoint) =>
    `${(pad + ((Date.parse(p.day) - first) / span) * (w - pad * 2)).toFixed(1)},${(pad + (1 - (p.price - lo) / range) * (h - pad * 2)).toFixed(1)}`;

  const solid: string[] = [];
  const gaps: string[] = [];
  let run: string[] = [xy(pts[0])];
  for (let i = 1; i < pts.length; i++) {
    const cur = xy(pts[i]);
    if (daysBetween(pts[i - 1].day, pts[i].day) > maxGapDays) {
      solid.push(run.join(' '));
      gaps.push(`${run[run.length - 1]} ${cur}`);
      run = [cur];
    } else {
      run.push(cur);
    }
  }
  solid.push(run.join(' '));
  return { solid, gaps };
}

type Lang = 'en' | 'he';

const LABELS: Record<VerdictKind, Record<Lang, string>> = {
  good: { en: 'Good time to buy', he: 'זמן טוב לקנות' },
  fair: { en: 'Fair price', he: 'מחיר הוגן' },
  wait: { en: 'Pricier than usual', he: 'יקר מהרגיל' },
  mixed: { en: 'Buyers are mixed', he: 'הקונים חלוקים' },
  new: { en: 'New to our tracking', he: 'חדש במעקב שלנו' },
};

export function verdictLabel(kind: VerdictKind, lang: Lang): string {
  return LABELS[kind][lang];
}

/** One plain sentence on why. `fmt` formats a price in the page's currency. */
export function verdictReason(v: Verdict, lang: Lang, fmt: (n: number) => string): string {
  const he = lang === 'he';
  const days = v.spanDays;
  switch (v.kind) {
    case 'new':
      return he
        ? 'עוד אין לנו מספיק ימים של מחירים כדי לשפוט. בדקו את הדירוג והביקורות.'
        : "We haven't tracked its price long enough to judge yet. Lean on the rating and reviews.";
    case 'mixed':
      return he
        ? 'הדירוג נמוך מהרגיל למוצרים שאנחנו ממליצים עליהם. קראו את הביקורות לפני שקונים.'
        : 'Its buyer rating is lower than the products we usually point to. Read the reviews first.';
    case 'good':
      if (v.isLowest) {
        return he
          ? `המחיר הנמוך ביותר שראינו ב-${days} הימים האחרונים. בדרך כלל ${fmt(v.median!)}.`
          : `The lowest price we've seen in ${days} days. It's usually around ${fmt(v.median!)}.`;
      }
      return he
        ? `${Math.abs(v.vsMedianPct!)}% מתחת למחיר הרגיל שלו (${fmt(v.median!)}) ב-${days} הימים האחרונים.`
        : `${Math.abs(v.vsMedianPct!)}% under its usual ${fmt(v.median!)} over the last ${days} days.`;
    case 'wait':
      return he
        ? `${v.vsMedianPct}% מעל המחיר הרגיל שלו (${fmt(v.median!)}). הוא כבר היה ב-${fmt(v.low!)}.`
        : `${v.vsMedianPct}% above its usual ${fmt(v.median!)}. We've seen it at ${fmt(v.low!)}.`;
    case 'fair':
    default:
      return he
        ? `קרוב למחיר הרגיל שלו (${fmt(v.median!)}). נע בין ${fmt(v.low!)} ל-${fmt(v.high!)}.`
        : `Close to its usual ${fmt(v.median!)}. It has ranged from ${fmt(v.low!)} to ${fmt(v.high!)}.`;
  }
}
