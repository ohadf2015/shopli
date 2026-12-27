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

import type { RegionConfig } from './regions';
import { plural } from './page-format';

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
/** Fewer recorded days than this don't show what a product usually costs, so its price is never called low. */
export const USUAL_MIN_DAYS = 10;
/** Buyer rating (0–100 positive feedback) under which we warn rather than recommend. */
export const MIXED_RATING = 88;
/** A real move, not rounding noise. */
export const GOOD_BELOW_PCT = -10;
export const WAIT_ABOVE_PCT = 10;

export function median(xs: number[]): number {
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

  const unjudged: Verdict = { kind: 'new', vsMedianPct: null, median: null, low: null, high: null, isLowest: false, perDay, readings, spanDays };
  if (readings < MIN_READINGS) return unjudged;

  const totals = { readings, spanDays, median: median(prices), low: Math.min(...prices), high: Math.max(...prices) };
  const judged = judge(totals, input.priceNow, input.rating);
  return judged.kind === 'new' ? unjudged : { ...judged, perDay, readings, spanDays };
}

/** One product's recorded prices as totals: what a verdict needs when the daily readings themselves are not at hand. */
export interface PriceTotals {
  readings: number;
  spanDays: number;
  median: number;
  low: number;
  high: number;
}

/** The verdict on today's price against totals of at least MIN_READINGS readings. 'new' for one that looks low on fewer than USUAL_MIN_DAYS. */
export function judge(t: PriceTotals, priceNow: number, rating: number) {
  const vsMedianPct = Math.round(((priceNow - t.median) / t.median) * 100);
  const isLowest = priceNow < t.median && priceNow <= t.low * 1.01;

  let kind: VerdictKind;
  if (rating > 0 && rating < MIXED_RATING) kind = 'mixed';
  else if (vsMedianPct <= GOOD_BELOW_PCT || isLowest) kind = t.readings < USUAL_MIN_DAYS ? 'new' : 'good';
  else if (vsMedianPct >= WAIT_ABOVE_PCT) kind = 'wait';
  else kind = 'fair';

  return { kind, vsMedianPct, median: t.median, low: Math.min(t.low, priceNow), high: Math.max(t.high, priceNow), isLowest };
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

/** The seller's list price when it is really above the price: a cent or two more is not a saving. */
export const shownListPrice = (p: { price: number; originalPrice?: number | null }): number | null =>
  p.originalPrice != null && p.originalPrice > p.price * (1 + SAME_PRICE_BAND) ? p.originalPrice : null;

/** An earlier price has to be this recent. A price that fell long ago and stayed is the price now, not a drop. */
export const DROP_NEWS_DAYS = 14;

/**
 * Proof of a real price drop, the one rule behind every "dropped" on the site and in the Telegram channel. Today's
 * price is at least DROP_MIN_PCT under a price we recorded on two or more days of the last DROP_NEWS_DAYS, and as
 * far under the product's own median over at least USUAL_MIN_DAYS recorded days before today. That earlier price has
 * to be what the product usually cost, not a few dear days; a price it already had before then is no drop; and an
 * earlier price above the seller's own list price was most likely read from another option of the listing. Of the
 * earlier prices that qualify the most recent one counts, so "was" is what the buyer would have paid lately. Null
 * when we can't back it, and the page then claims no drop.
 */
export function priceDropProof({ priceNow, history, today = new Date().toISOString().slice(0, 10), listPrice }: {
  priceNow: number;
  history: PricePoint[];
  /** The day of priceNow. A reading of that day is not an earlier price. */
  today?: string;
  /** The seller's list price, as shownListPrice gives it. */
  listPrice?: number | null;
}): DropProof | null {
  const before = history
    .filter((p) => p.price > 0 && /^\d{4}-\d{2}-\d{2}$/.test(p.day) && p.day < today)
    .sort((a, b) => a.day.localeCompare(b.day));
  if (before.length < USUAL_MIN_DAYS || !(priceNow > 0)) return null;
  const pctUnder = (price: number) => Math.round((1 - priceNow / price) * 100);
  const usual = median(before.map((p) => p.price));
  if (pctUnder(usual) < DROP_MIN_PCT) return null;

  let best: DropProof | null = null;
  for (const c of before) {
    const near = before.filter((p) => Math.abs(p.price - c.price) <= c.price * SAME_PRICE_BAND);
    if (near.length < 2) continue;
    const wasPrice = median(near.map((p) => p.price));
    const pct = pctUnder(wasPrice);
    if (pct < DROP_MIN_PCT) continue;
    const wasDay = near[near.length - 1].day;
    if (!best || wasDay > best.wasDay || (wasDay === best.wasDay && pct > best.pct)) {
      best = { wasPrice, fromDay: near[0].day, wasDay, seen: near.length, pct };
    }
  }
  if (!best || daysBetween(best.wasDay, today) > DROP_NEWS_DAYS) return null;
  if (best.wasPrice > usual * (1 + DROP_MIN_PCT / 100) || (listPrice && best.wasPrice > listPrice)) return null;
  const { wasDay } = best;
  return before.some((p) => p.day < wasDay && p.price <= priceNow * (1 + SAME_PRICE_BAND)) ? null : best;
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

type Lang = RegionConfig['lang'];

const LABELS: Record<VerdictKind, Record<Lang, string>> = {
  good: { en: 'Good time to buy', he: 'זמן טוב לקנות', fr: 'Bon moment pour acheter', de: 'Guter Kaufzeitpunkt', es: 'Buen momento para comprar', it: 'Buon momento per comprare', ru: 'Хорошее время для покупки' },
  fair: { en: 'Fair price', he: 'מחיר הוגן', fr: 'Prix correct', de: 'Fairer Preis', es: 'Precio razonable', it: 'Prezzo giusto', ru: 'Нормальная цена' },
  wait: { en: 'Pricier than usual', he: 'יקר מהרגיל', fr: 'Plus cher que d’habitude', de: 'Teurer als sonst', es: 'Más caro de lo normal', it: 'Più caro del solito', ru: 'Дороже обычного' },
  mixed: { en: 'Buyers are mixed', he: 'הקונים חלוקים', fr: 'Avis partagés', de: 'Geteilte Meinungen', es: 'Opiniones divididas', it: 'Pareri discordanti', ru: 'Покупатели расходятся во мнениях' },
  new: { en: 'New to our tracking', he: 'חדש במעקב שלנו', fr: 'Suivi depuis peu', de: 'Neu erfasst', es: 'Seguimiento reciente', it: 'Seguito da poco', ru: 'Следим недавно' },
};

export function verdictLabel(kind: VerdictKind, lang: Lang): string {
  return LABELS[kind][lang];
}

interface ReasonFacts {
  days: number;
  /** Distance from the usual price in whole percent, without its sign. */
  pct: number;
  usual: string;
  low: string;
  high: string;
}

interface Reasons {
  new: string;
  mixed: string;
  lowest: (f: ReasonFacts) => string;
  good: (f: ReasonFacts) => string;
  wait: (f: ReasonFacts) => string;
  fair: (f: ReasonFacts) => string;
}

const REASONS: Record<Lang, Reasons> = {
  en: {
    new: "We haven't tracked its price long enough to judge yet. Lean on the rating and the number of orders.",
    mixed: 'Its buyer rating is lower than the products we usually point to. Read the reviews on AliExpress first.',
    lowest: (f) => `The lowest price we've seen in ${f.days} days. It's usually around ${f.usual}.`,
    good: (f) => `${f.pct}% under its usual ${f.usual} over the last ${f.days} days.`,
    wait: (f) => `${f.pct}% above its usual ${f.usual}. We've seen it at ${f.low}.`,
    fair: (f) => `Close to its usual ${f.usual}. It has ranged from ${f.low} to ${f.high}.`,
  },
  he: {
    new: 'עוד אין לנו מספיק ימים של מחירים כדי לשפוט. בדקו את הדירוג ואת מספר ההזמנות.',
    mixed: 'הדירוג נמוך מהרגיל למוצרים שאנחנו ממליצים עליהם. קראו את הביקורות באליאקספרס לפני שקונים.',
    lowest: (f) => `המחיר הנמוך ביותר שראינו ב-${f.days} הימים האחרונים. בדרך כלל ${f.usual}.`,
    good: (f) => `${f.pct}% מתחת למחיר הרגיל שלו (${f.usual}) ב-${f.days} הימים האחרונים.`,
    wait: (f) => `${f.pct}% מעל המחיר הרגיל שלו (${f.usual}). הוא כבר היה ב-${f.low}.`,
    fair: (f) => `קרוב למחיר הרגיל שלו (${f.usual}). נע בין ${f.low} ל-${f.high}.`,
  },
  fr: {
    new: 'Nous suivons ce prix depuis trop peu de temps pour en juger. Fiez-vous à la note et au nombre de commandes.',
    mixed: 'Sa note est plus basse que celle des produits que nous conseillons d’habitude. Lisez d’abord les avis sur AliExpress.',
    lowest: (f) => `Le prix le plus bas que nous ayons vu en ${plural('fr', f.days, `${f.days} jour`, `${f.days} jours`)}. D’habitude, il tourne autour de ${f.usual}.`,
    good: (f) => `${f.pct} % sous son prix habituel (${f.usual}) sur ${plural('fr', f.days, `${f.days} jour`, `les ${f.days} derniers jours`)}.`,
    wait: (f) => `${f.pct} % au-dessus de son prix habituel (${f.usual}). Nous l’avons déjà vu à ${f.low}.`,
    fair: (f) => `Proche de son prix habituel (${f.usual}). Il a varié entre ${f.low} et ${f.high}.`,
  },
  de: {
    new: 'Wir beobachten den Preis noch nicht lange genug, um ihn einzuschätzen. Achte auf die Bewertung und die Zahl der Bestellungen.',
    mixed: 'Die Bewertung ist schlechter als bei den Produkten, die wir sonst empfehlen. Lies zuerst die Rezensionen auf AliExpress.',
    lowest: (f) => `Der niedrigste Preis, den wir in ${plural('de', f.days, `${f.days} Tag`, `${f.days} Tagen`)} gesehen haben. Üblich sind rund ${f.usual}.`,
    good: (f) => `${f.pct} % unter dem üblichen Preis (${f.usual}) ${plural('de', f.days, `über ${f.days} Tag`, `der letzten ${f.days} Tage`)}.`,
    wait: (f) => `${f.pct} % über dem üblichen Preis (${f.usual}). Wir haben es schon für ${f.low} gesehen.`,
    fair: (f) => `Nah am üblichen Preis (${f.usual}). Bisher lag er zwischen ${f.low} und ${f.high}.`,
  },
  es: {
    new: 'Llevamos poco tiempo siguiendo su precio y aún no podemos valorarlo. Fíjate en la valoración y el número de pedidos.',
    mixed: 'Su valoración es más baja que la de los productos que solemos recomendar. Lee antes las reseñas en AliExpress.',
    lowest: (f) => `El precio más bajo que hemos visto en ${plural('es', f.days, `${f.days} día`, `${f.days} días`)}. Lo habitual son unos ${f.usual}.`,
    good: (f) => `Un ${f.pct} % por debajo de su precio habitual (${f.usual}) en ${plural('es', f.days, `${f.days} día`, `los últimos ${f.days} días`)}.`,
    wait: (f) => `Un ${f.pct} % por encima de su precio habitual (${f.usual}). Lo hemos visto a ${f.low}.`,
    fair: (f) => `Cerca de su precio habitual (${f.usual}). Ha estado entre ${f.low} y ${f.high}.`,
  },
  it: {
    new: 'Seguiamo questo prezzo da troppo poco per giudicarlo. Per ora guarda la valutazione e il numero di ordini.',
    mixed: 'La sua valutazione è più bassa di quella dei prodotti che consigliamo di solito. Leggi prima le recensioni su AliExpress.',
    lowest: (f) => `Il prezzo più basso che abbiamo visto in ${plural('it', f.days, `${f.days} giorno`, `${f.days} giorni`)}. Di solito costa circa ${f.usual}.`,
    good: (f) => `${f.pct}% in meno rispetto al prezzo abituale (${f.usual}) ${plural('it', f.days, `in ${f.days} giorno`, `degli ultimi ${f.days} giorni`)}.`,
    wait: (f) => `${f.pct}% in più rispetto al prezzo abituale (${f.usual}). Lo abbiamo visto a ${f.low}.`,
    fair: (f) => `Vicino al suo prezzo abituale (${f.usual}). Finora è stato tra ${f.low} e ${f.high}.`,
  },
  ru: {
    new: 'Мы следим за этой ценой слишком недолго, чтобы её оценить. Ориентируйтесь на рейтинг и число заказов.',
    mixed: 'Рейтинг ниже, чем у товаров, которые мы обычно советуем. Сначала прочитайте отзывы на AliExpress.',
    lowest: (f) => `Самая низкая цена, которую мы видели за ${f.days} дн. Обычно около ${f.usual}.`,
    good: (f) => `На ${f.pct}% ниже обычной цены (${f.usual}) за последние ${f.days} дн.`,
    wait: (f) => `На ${f.pct}% выше обычной цены (${f.usual}). Мы видели и ${f.low}.`,
    fair: (f) => `Близко к обычной цене (${f.usual}). Менялась от ${f.low} до ${f.high}.`,
  },
};

/** One plain sentence on why. `fmt` formats a price in the page's currency. */
export function verdictReason(v: Verdict, lang: Lang, fmt: (n: number) => string): string {
  const r = REASONS[lang];
  if (v.kind === 'new' || v.kind === 'mixed') return r[v.kind];
  const facts = { days: v.spanDays, pct: Math.abs(v.vsMedianPct!), usual: fmt(v.median!), low: fmt(v.low!), high: fmt(v.high!) };
  return r[v.kind === 'good' && v.isLowest ? 'lowest' : v.kind](facts);
}
