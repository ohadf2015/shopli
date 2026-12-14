/**
 * The 12.12 report: for each product we tracked before AliExpress's December
 * sale, did its price on sale days sit below its own usual price, or did it
 * go up first and come back down?
 *
 * Built only from product_volume_snapshots (one price and one lifetime order
 * count per product per day, lib/trend-velocity.ts) and feed_products (title,
 * image, rating). A seller's list price is never used: the "-60%" sticker is
 * measured against a number the seller types in. Same yardstick as the weekly
 * issue (lib/weekly.ts) and the product page verdict (lib/verdict.ts): a
 * product is compared with its OWN recorded prices.
 *
 * A report is a pure function of the snapshots up to `today`, so it fills in
 * during the sale and is fixed once the last sale day has been recorded.
 */

import { PRICE_SERIES_START } from './verdict';
import { medianDailyRate } from './daily-rate';
import {
  addDays,
  daysBetween,
  dedupeListings,
  DROP_MIN_PCT,
  DROP_MIN_PER_DAY,
  DROP_MIN_RATING,
  MIN_PRICE_READINGS,
  type ProductMeta,
  type Reading,
} from './weekly';

export const SALE_REPORT: Readonly<Record<'baselineFrom' | 'baselineTo' | 'runUpFrom' | 'saleFrom' | 'saleTo' | 'mainDay' | 'promoUntil', string>> = {
  /** First and last day of the before-sale record. */
  baselineFrom: PRICE_SERIES_START,
  baselineTo: '2026-12-06',
  /** The last seven days of the before-sale record: the run-up to the sale. */
  runUpFrom: '2026-11-30',
  /** Sale-day readings. The days between baselineTo and saleFrom are left out: the sale opens at different times in different regions. */
  saleFrom: '2026-12-08',
  saleTo: '2026-12-14',
  /** 12.12 itself. */
  mainDay: '2026-12-12',
  /** Home page and blog index link to the report until this day. */
  promoUntil: '2026-12-31',
};

/** A product needs this many priced days before the sale to have a usual price. */
export const MIN_BASELINE_READINGS = MIN_PRICE_READINGS;
/** Run-up and earlier readings needed to say the price went up before the sale. */
export const MIN_RUNUP_READINGS = 3;
export const MIN_EARLIER_READINGS = 5;
/** The run-up median is at least this far above the earlier median: the price was raised. */
export const RAISE_MIN_PCT = 10;
/** Cheaper than the run-up price by at least this much, so a "discount" is visible from there. */
export const VISIBLE_CUT_PCT = 5;
/** A real drop: at least this far under the product's own usual price. Same bar as the weekly. */
export const REAL_DROP_MIN_PCT = DROP_MIN_PCT;
/** Fewer judged products than this and the report shows no figures. */
export const MIN_JUDGED = 30;
export const PICK_LIMIT = 8;
export const INFLATED_LIMIT = 6;
/** Orders per day are read over this many days up to the latest reading. */
export const RATE_WINDOW_DAYS = 14;

export type SaleVerdict = 'real' | 'inflated' | 'dearer' | 'flat';
export type SaleStatus = 'waiting' | 'live' | 'final';

export interface SaleItem {
  id: string;
  title: string;
  imageUrl: string;
  currency: string;
  category: string;
  rating: number;
  volume: number;
  verdict: SaleVerdict;
  /** Median of the before-sale readings. */
  usual: number;
  /** Median of the last seven before-sale days, when there are enough readings. */
  runUp: number | null;
  /** Latest sale-day price and the day it was recorded. */
  sale: number;
  saleDay: string;
  /** Sale price against usual, percent (negative = cheaper). */
  vsUsualPct: number;
  /** Sale price against the run-up price, percent (negative = cheaper). */
  vsRunUpPct: number | null;
  /** Run-up price against the earlier before-sale price, percent. */
  risePct: number | null;
  perDay: number;
  readings: number;
}

export interface SaleStats {
  /** Products with enough before-sale days to have a usual price. */
  baselined: number;
  /** Of those, products with a sale-day price. */
  judged: number;
  real: number;
  inflated: number;
  dearer: number;
  flat: number;
  /** Judged products whose price went up in the run-up, whatever the sale did after. */
  raised: number;
  /** Median of every judged product's sale price against its usual price, percent. */
  medianVsUsualPct: number | null;
}

export interface SaleReport {
  region: string;
  status: SaleStatus;
  /** Latest sale-day reading used, or null before any. */
  asOf: string | null;
  stats: SaleStats;
  picks: SaleItem[];
  inflated: SaleItem[];
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
const pct = (a: number, b: number) => Math.round((a / b - 1) * 100);

/** A report with no figures: what the page shows before enough sale-day prices exist. */
export function emptyReport(region: string): SaleReport {
  return {
    region,
    status: 'waiting',
    asOf: null,
    stats: { baselined: 0, judged: 0, real: 0, inflated: 0, dearer: 0, flat: 0, raised: 0, medianVsUsualPct: null },
    picks: [],
    inflated: [],
  };
}

/**
 * Build the report from raw readings. Pure and deterministic. `today` is a
 * YYYY-MM-DD UTC day: after SALE_REPORT.saleTo the report is final.
 */
export function buildSaleReport(
  region: string,
  series: Map<string, Reading[]>,
  meta: Map<string, ProductMeta>,
  today: string
): SaleReport {
  const R = SALE_REPORT;
  const out = emptyReport(region);
  const items: SaleItem[] = [];
  const changes: number[] = [];
  let asOf = '';

  for (const id of [...series.keys()].sort()) {
    const all = series
      .get(id)!
      .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.day) && r.day >= R.baselineFrom && r.day <= R.saleTo)
      .sort((a, b) => a.day.localeCompare(b.day));
    const priced = all.filter((r) => r.price != null && r.price > 0) as Array<Reading & { price: number }>;
    const base = priced.filter((r) => r.day <= R.baselineTo);
    if (base.length < MIN_BASELINE_READINGS) continue;
    out.stats.baselined++;

    const saleReadings = priced.filter((r) => r.day >= R.saleFrom);
    if (!saleReadings.length) continue;
    const last = saleReadings[saleReadings.length - 1];
    if (last.day > asOf) asOf = last.day;

    const usual = median(base.map((r) => r.price));
    const runUpReadings = base.filter((r) => r.day >= R.runUpFrom);
    const earlier = base.filter((r) => r.day < R.runUpFrom);
    const runUp = runUpReadings.length >= MIN_RUNUP_READINGS ? median(runUpReadings.map((r) => r.price)) : null;
    const earlierMedian = earlier.length >= MIN_EARLIER_READINGS ? median(earlier.map((r) => r.price)) : null;
    const risePct = runUp != null && earlierMedian != null ? pct(runUp, earlierMedian) : null;
    const raised = risePct != null && risePct >= RAISE_MIN_PCT;

    const vsUsualPct = pct(last.price, usual);
    const vsRunUpPct = runUp != null ? pct(last.price, runUp) : null;

    let verdict: SaleVerdict;
    if (vsUsualPct <= -REAL_DROP_MIN_PCT) verdict = 'real';
    else if (raised && vsRunUpPct != null && vsRunUpPct <= -VISIBLE_CUT_PCT) verdict = 'inflated';
    else if (vsUsualPct >= REAL_DROP_MIN_PCT) verdict = 'dearer';
    else verdict = 'flat';

    const m = meta.get(id);
    const rate = medianDailyRate(all.filter((r) => r.day >= addDays(last.day, -RATE_WINDOW_DAYS)));
    out.stats.judged++;
    out.stats[verdict]++;
    if (raised) out.stats.raised++;
    changes.push(vsUsualPct);

    if (m) {
      items.push({
        id,
        title: m.title,
        imageUrl: m.imageUrl,
        currency: m.currency,
        category: m.category,
        rating: m.rating,
        volume: last.volume,
        verdict,
        usual: round2(usual),
        runUp: runUp != null ? round2(runUp) : null,
        sale: last.price,
        saleDay: last.day,
        vsUsualPct,
        vsRunUpPct,
        risePct: risePct,
        perDay: rate != null && rate > 0 ? round1(rate) : 0,
        readings: base.length,
      });
    }
  }

  out.asOf = asOf || null;
  if (out.stats.judged < MIN_JUDGED) return { ...out, status: 'waiting' };

  out.stats.medianVsUsualPct = Math.round(median(changes));
  out.status = today > R.saleTo || (asOf && asOf >= R.saleTo) ? 'final' : 'live';

  const usable = (p: SaleItem) => !!p.title && !!p.imageUrl;
  // A pick is a drop the shopper can still get: priced in the last day or two of the record.
  const current = (p: SaleItem) => !!asOf && daysBetween(p.saleDay, asOf) <= 1;
  out.picks = dedupeListings(
    items
      .filter(
        (p) =>
          p.verdict === 'real' &&
          usable(p) &&
          current(p) &&
          (p.rating === 0 || p.rating >= DROP_MIN_RATING) &&
          p.perDay >= DROP_MIN_PER_DAY
      )
      .sort((a, b) => a.vsUsualPct - b.vsUsualPct || b.perDay - a.perDay || a.id.localeCompare(b.id))
  ).slice(0, PICK_LIMIT);
  out.inflated = dedupeListings(
    items
      .filter((p) => p.verdict === 'inflated' && usable(p))
      .sort((a, b) => (b.risePct ?? 0) - (a.risePct ?? 0) || b.perDay - a.perDay || a.id.localeCompare(b.id))
  ).slice(0, INFLATED_LIMIT);
  return out;
}

/** Outside the US the record behind the report held US prices (see MISPRICED_FROM), so those regions show no figures. */
export const saleReportWithdrawn = (region: string): boolean => region !== 'us';

/** The home page and blog index point at the report until promoUntil. */
export function saleReportPromoVisible(today: string, region: string): boolean {
  return saleReportWithdrawn(region) ? false : today <= SALE_REPORT.promoUntil;
}
