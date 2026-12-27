/**
 * מבצעים עלי אקספרס: the Hebrew weekly deals page for Israel (/il/aliexpress-deals).
 *
 * It is one view of the same weekly issue the Shopli Weekly publishes
 * (lib/weekly.ts), so the two pages can never disagree about a drop:
 *  - verified price drops: the issue's drops (DROP_MIN_PCT+ under the product's
 *    own median price over PRICE_WINDOW_DAYS, with the issue's quality gates);
 *  - top risers: products whose orders per day this week rose the most against
 *    the week before, both measured with medianDailyRate (lib/daily-rate.ts);
 *  - Israel landed cost for each listed product, from the import-cost estimator
 *    behind /landed (lib/landed-cost.ts). Shipping is not in our snapshots, so
 *    the estimate is before shipping and the copy says so.
 *
 * Pure: same snapshots in, same page out. The database half is weekly-store.ts.
 */

import { medianDailyRate } from './daily-rate';
import { estimateLandedCost, DUTY_FREE_THRESHOLD_USD, IL_VAT_RATE } from './landed-cost';
import { GO_PATH } from './out-link';
import { SITE_URL } from './seo';
import {
  addDays,
  dedupeListings,
  fmtInt,
  fmtMoney,
  formatDay,
  shortTitle,
  DROP_MIN_PCT,
  DROP_MIN_RATING,
  MIN_PRICE_READINGS,
  PRICE_WINDOW_DAYS,
  type ProductMeta,
  type Reading,
  type WeeklyDrop,
  type WeeklyIssue,
  noDropsNote,
} from './weekly';

export const IL_DEALS_PATH = '/il/aliexpress-deals';
export const IL_DEALS_MD_PATH = '/il/aliexpress-deals.md';
export const IL_WEEKLY_PATH = '/il/weekly';

/** A riser must sell at least this many a day this week, so a jump from 0.1 to 0.5 is not a "trend". */
export const RISER_MIN_PER_DAY = 5;
/** And its orders per day must be at least this much above the week before. */
export const RISER_MIN_RISE_PCT = 25;
export const RISER_LIMIT = 8;

export interface LandedLine {
  /** Estimated total in shekels before shipping. */
  totalIls: number;
  dutyFree: boolean;
}

export interface IlRiser {
  id: string;
  title: string;
  imageUrl: string;
  currency: string;
  rating: number;
  volume: number;
  price: number;
  perDay: number;
  prevPerDay: number;
  risePct: number;
}

export interface IlDealsPage {
  issueDate: string;
  asOf: string;
  weekFrom: string;
  drops: Array<WeeklyDrop & { landed: LandedLine | null }>;
  risers: Array<IlRiser & { landed: LandedLine | null }>;
  stats: WeeklyIssue['stats'];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function landedLine(price: number, currency: string, usdIls?: number): LandedLine | null {
  const input = { price, currency: currency || 'ILS' };
  const est = usdIls == null ? estimateLandedCost(input) : estimateLandedCost(input, usdIls);
  return est ? { totalIls: est.totalIls, dutyFree: est.dutyFree } : null;
}

/** Our affiliate redirect for a product id, or null when the id is not an AliExpress item id. */
export function buyHref(id: string): string | null {
  return /^\d{10,20}$/.test(id) ? `${GO_PATH}?id=${id}` : null;
}

function weekRates(readings: Reading[], asOf: string): { now: number; prev: number } | null {
  const sorted = readings
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.day) && r.day <= asOf)
    .sort((a, b) => a.day.localeCompare(b.day));
  const last = sorted[sorted.length - 1];
  if (!last || last.day !== asOf) return null;
  const weekTarget = addDays(asOf, -7);
  const prevTarget = addDays(asOf, -14);
  const now = medianDailyRate(sorted.filter((r) => r.day >= weekTarget));
  const prev = medianDailyRate(sorted.filter((r) => r.day >= prevTarget && r.day <= weekTarget));
  if (now == null || prev == null || prev <= 0) return null;
  return { now, prev };
}

export function topRisers(
  series: Map<string, Reading[]>,
  meta: Map<string, ProductMeta>,
  asOf: string,
  limit = RISER_LIMIT
): IlRiser[] {
  const out: IlRiser[] = [];
  for (const id of [...series.keys()].sort()) {
    const m = meta.get(id);
    if (!m || !m.title || !m.imageUrl) continue;
    if (m.rating > 0 && m.rating < DROP_MIN_RATING) continue;
    const rates = weekRates(series.get(id)!, asOf);
    if (!rates || rates.now < RISER_MIN_PER_DAY) continue;
    const risePct = Math.round((rates.now / rates.prev - 1) * 100);
    if (risePct < RISER_MIN_RISE_PCT) continue;
    const sorted = series.get(id)!.filter((r) => r.day <= asOf).sort((a, b) => a.day.localeCompare(b.day));
    const last = sorted[sorted.length - 1];
    const price = last.price || m.price;
    if (!price || price <= 0) continue;
    out.push({
      id,
      title: m.title,
      imageUrl: m.imageUrl,
      currency: m.currency,
      rating: m.rating,
      volume: last.volume,
      price,
      perDay: round1(rates.now),
      prevPerDay: round1(rates.prev),
      risePct,
    });
  }
  return dedupeListings(out.sort((a, b) => b.risePct - a.risePct || b.perDay - a.perDay || a.id.localeCompare(b.id))).slice(
    0,
    limit
  );
}

export function buildIlDealsPage(
  issue: WeeklyIssue,
  series: Map<string, Reading[]>,
  meta: Map<string, ProductMeta>,
  usdIls?: number
): IlDealsPage {
  const dropIds = new Set(issue.drops.map((d) => d.id));
  const risers = topRisers(series, meta, issue.asOf, RISER_LIMIT + dropIds.size).filter((r) => !dropIds.has(r.id));
  return {
    issueDate: issue.issueDate,
    asOf: issue.asOf,
    weekFrom: issue.weekFrom,
    drops: issue.drops.map((d) => ({ ...d, landed: landedLine(d.price, d.currency, usdIls) })),
    risers: risers.slice(0, RISER_LIMIT).map((r) => ({ ...r, landed: landedLine(r.price, r.currency, usdIls) })),
    stats: issue.stats,
  };
}

// ---------------------------------------------------------------------------
// Hebrew copy. Every number is interpolated from the page data or imported
// from the module that computes with it.
// ---------------------------------------------------------------------------

export function weekRangeHe(page: { weekFrom: string; asOf: string }): string {
  return `${formatDay(page.weekFrom, 'he')} עד ${formatDay(page.asOf, 'he')}`;
}

export function ilDealsTitle(page: { weekFrom: string; asOf: string }): string {
  return `מבצעים עלי אקספרס השבוע: ${weekRangeHe(page)} | שופלי`;
}

export function landedTextHe(l: LandedLine | null): string {
  if (!l) return '';
  const ils = `₪${Math.round(l.totalIls).toLocaleString('he-IL')}`;
  return l.dutyFree
    ? `מחיר משוער לפני משלוח: כ-${ils}, בלי מע״מ (עד $${DUTY_FREE_THRESHOLD_USD})`
    : `מחיר משוער כולל מע״מ ${Math.round(IL_VAT_RATE * 100)}%, לפני משלוח: כ-${ils}`;
}

/** The summary at the top: short sentences an answer engine can quote as they are. */
export function ilDealsSummary(page: IlDealsPage): string[] {
  const out: string[] = [];
  const range = weekRangeHe(page);
  const n = page.drops.length;
  out.push(
    n
      ? `מבצעים עלי אקספרס לשבוע ${range}: ${fmtInt(n, 'he')} מוצרים שמחירם השבוע נמוך ב-${DROP_MIN_PCT}% ומעלה מהמחיר הרגיל שלהם עצמם.`
      : !page.stats.judged
        ? `מבצעים עלי אקספרס לשבוע ${range}. ${noDropsNote(0, 'he')}`
        : `מבצעים עלי אקספרס לשבוע ${range}: השבוע לא מצאנו ירידת מחיר אמיתית של ${DROP_MIN_PCT}% ומעלה מתחת למחיר הרגיל.`
  );
  const { stats } = page;
  if (stats.judged > 0) {
    const pct = Math.round((stats.realDrops / stats.judged) * 100);
    out.push(
      `בדקנו ${fmtInt(stats.judged, 'he')} מוצרים שיש לנו עליהם לפחות ${MIN_PRICE_READINGS} ימי מחיר, ורק אצל ${fmtInt(stats.realDrops, 'he')} מהם (${pct}%) המחיר באמת ירד. "המחיר הרגיל" הוא החציון של המחירים שרשמנו ב-${PRICE_WINDOW_DAYS} הימים האחרונים.`
    );
  }
  const deepest = page.drops[0];
  if (deepest) {
    out.push(
      `הירידה הגדולה: ${shortTitle(deepest.title, 50)}, ${fmtMoney(deepest.price, deepest.currency, 'he')} במקום ${fmtMoney(deepest.usual, deepest.currency, 'he')} בדרך כלל, זול ב-${deepest.dropPct}% מהרגיל.`
    );
  }
  const riser = page.risers[0];
  if (riser) {
    out.push(
      `המוצר שהזמנותיו עלו הכי הרבה: ${shortTitle(riser.title, 50)}, כ-${fmtInt(riser.perDay, 'he')} הזמנות ביום השבוע מול כ-${fmtInt(riser.prevPerDay, 'he')} בשבוע שלפני (+${riser.risePct}%).`
    );
  }
  return out;
}

export function ilDealsDescription(page: IlDealsPage): string {
  const n = page.drops.length;
  return [
    `מבצעים ודילים עלי אקספרס לשבוע ${weekRangeHe(page)}:`,
    n ? `${fmtInt(n, 'he')} ירידות מחיר מאומתות מול המחיר הרגיל של המוצר,` : 'בלי ירידות מחיר מאומתות השבוע,',
    'המוצרים שההזמנות שלהם עולות, והעלות המשוערת עד הבית בישראל. מתעדכן כל שבוע.',
  ].join(' ');
}

export interface Faq {
  q: string;
  a: string;
}

export function ilDealsFaq(): Faq[] {
  const vat = Math.round(IL_VAT_RATE * 100);
  return [
    {
      q: 'איך יודעים שמבצע עלי אקספרס הוא אמיתי?',
      a: `אנחנו רושמים כל יום את המחיר של כל מוצר ומשווים את המחיר של השבוע לחציון של המחירים שרשמנו ב-${PRICE_WINDOW_DAYS} הימים האחרונים. רק מוצר שזול ב-${DROP_MIN_PCT}% ומעלה מהמחיר הזה נכנס לרשימת ירידות המחיר. מחיר שהמוצר כבר היה בו קודם, או כזה שנמוך רק לעומת כמה ימים יקרים, לא נספר כירידה. אחוז ההנחה שכתוב ליד המוצר מחושב מול מחיר מחירון שהמוכר קובע, ולכן הוא לא אומר אם המוצר באמת זול עכשיו.`,
    },
    {
      q: 'כל כמה זמן הדף מתעדכן?',
      a: 'פעם בשבוע, ביום ראשון, מהנתונים שאנחנו רושמים כל לילה. בראש הדף מופיעים התאריכים של השבוע שהנתונים מכסים.',
    },
    {
      q: 'מה זה "מוצרים שההזמנות שלהם עולות"?',
      a: `מוצרים שקצב ההזמנות שלהם השבוע גבוה ב-${RISER_MIN_RISE_PCT}% ומעלה מהשבוע שלפני, לפי מונה ההזמנות של אליאקספרס, ושנמכרים לפחות ${RISER_MIN_PER_DAY} פעמים ביום. זה מראה מה קונים עכשיו יותר, לא שהמחיר שלהם ירד.`,
    },
    {
      q: 'כמה אשלם עד הבית בישראל?',
      a: `ליד כל מוצר מופיעה הערכה של המחיר בשקלים עם מע״מ, לפי אותו חישוב של מחשבון העלות לישראל: מוצר שערכו עד $${DUTY_FREE_THRESHOLD_USD} פטור ממע״מ וממכס, ומעל זה מתווסף מע״מ של ${vat}%. ההערכה היא לפני דמי משלוח, כי עלות המשלוח לא נרשמת אצלנו. מחיר המשלוח מופיע בקופה של אליאקספרס.`,
    },
    {
      q: 'האם הקישורים הם קישורי שותפים?',
      a: 'כן. אם קונים דרך הקישורים שלנו לאליאקספרס, ייתכן שנקבל עמלה, והמחיר שלכם לא משתנה. העמלה לא משפיעה על אילו מוצרים מופיעים בדף.',
    },
  ];
}

/** Markdown mirror for answer engines (/il/aliexpress-deals.md). */
export function ilDealsMarkdown(page: IlDealsPage | null): string {
  const url = `${SITE_URL}${IL_DEALS_PATH}`;
  const out: string[] = ['# מבצעים עלי אקספרס השבוע', ''];
  if (!page) {
    out.push('אין לנו עדיין מספיק נתונים לשבוע הזה.', '', `URL: ${url}`, '');
    return out.join('\n');
  }
  out.push(`URL: ${url}`, '', `השבוע: ${weekRangeHe(page)}`, '');
  out.push('## בקצרה', '', ...ilDealsSummary(page).map((s) => `- ${s}`), '');
  const row = (p: { id: string; title: string; price: number; currency: string; landed: LandedLine | null }, extra: string) => {
    const buy = buyHref(p.id);
    return `- [${p.title}](${SITE_URL}/il/product/${p.id}): ${fmtMoney(p.price, p.currency, 'he')}${extra ? `, ${extra}` : ''}${
      p.landed ? `. ${landedTextHe(p.landed)}` : ''
    }${buy ? `. [קנייה באליאקספרס](${SITE_URL}${buy})` : ''}`;
  };
  out.push(`## ירידות מחיר מאומתות`, '');
  if (!page.drops.length) out.push(!page.stats.judged ? noDropsNote(0, 'he') : `השבוע לא מצאנו ירידת מחיר אמיתית של ${DROP_MIN_PCT}% ומעלה מתחת למחיר הרגיל.`);
  for (const d of page.drops) {
    out.push(row(d, `במקום ${fmtMoney(d.usual, d.currency, 'he')} בדרך כלל, זול ב-${d.dropPct}% מהרגיל`));
  }
  out.push('', '## מוצרים שההזמנות שלהם עולות', '');
  if (!page.risers.length) out.push('השבוע אין מוצרים שעברו את הרף.');
  for (const r of page.risers) {
    out.push(row(r, `כ-${fmtInt(r.perDay, 'he')} הזמנות ביום מול כ-${fmtInt(r.prevPerDay, 'he')} בשבוע שלפני (+${r.risePct}%)`));
  }
  out.push('', '## שאלות נפוצות', '');
  for (const f of ilDealsFaq()) out.push(`**${f.q}**`, '', f.a, '');
  out.push(`עוד על השבוע: [שופלי השבועי](${SITE_URL}${IL_WEEKLY_PATH})`, '');
  return out.join('\n');
}
