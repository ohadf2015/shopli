import type { DropProof, Verdict } from '../lib/verdict';
import { verdictLabel, verdictReason } from '../lib/verdict';

/**
 * The answer to "is this a good buy?", at the top of every product page,
 * laid out as a till receipt: our own readings, a stamp with the verdict.
 */

/** Only a good price gets the green stamp; every other verdict is stamped in grey. */
const STAMP: Record<Verdict['kind'], 'drop' | 'plain'> = {
  good: 'drop',
  fair: 'plain',
  wait: 'plain',
  mixed: 'plain',
  new: 'plain',
};

export default function VerdictCard({
  verdict,
  spark,
  rating,
  ratingCount,
  currencySymbol,
  rtl,
  drop,
  priceNow,
}: {
  verdict: Verdict;
  /** Precomputed sparkline for a 320×72 box; empty when there is too little history. */
  spark: { solid: string[]; gaps: string[] };
  /** 0–100 positive feedback. */
  rating: number;
  ratingCount: number | null;
  currencySymbol: string;
  rtl: boolean;
  /** Set only when our own daily readings back a drop. */
  drop?: DropProof | null;
  priceNow?: number;
}) {
  const lang = rtl ? 'he' : 'en';
  const fmt = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
  const nf = (n: number) => n.toLocaleString(rtl ? 'he-IL' : 'en-US');
  const day = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(rtl ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const stars = rating > 0 ? (rating / 20).toFixed(1) : null;

  const cells: Array<{ label: string; value: string }> = [];
  if (verdict.vsMedianPct != null) {
    cells.push({
      label: rtl ? 'מול הרגיל' : 'vs its usual',
      value:
        verdict.vsMedianPct === 0
          ? rtl ? 'כרגיל' : 'Same'
          : `${verdict.vsMedianPct > 0 ? '+' : '−'}${Math.abs(verdict.vsMedianPct)}%`,
    });
  }
  if (stars) {
    cells.push({
      label: rtl ? 'קונים' : 'Buyers',
      value: ratingCount ? `${stars} · ${nf(ratingCount)}` : stars,
    });
  }
  if (verdict.perDay != null && verdict.perDay > 0) {
    cells.push({ label: rtl ? 'נמכר' : 'Selling', value: rtl ? `~${nf(verdict.perDay)} ביום` : `~${nf(verdict.perDay)}/day` });
  }

  return (
    <section
      aria-label={rtl ? 'האם כדאי לקנות' : 'Is it a good buy'}
      className="relative mb-5 rounded-lg bg-white p-4 sm:p-5 flex flex-col gap-3"
      style={{ borderTop: '2px dashed var(--shopli-line-strong)', boxShadow: 'var(--shopli-shadow)', color: '#141414' }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="price-mono m-0 text-xs tracking-[0.12em] uppercase" style={{ color: '#5C554C' }}>
          {rtl ? 'בדיקת מחיר של שופלי' : 'Shopli price check'}
          {verdict.spanDays ? (rtl ? ` · ${verdict.spanDays} ימים` : ` · ${verdict.spanDays} days`) : ''}
        </p>
        <span className={`price-stamp price-stamp--${STAMP[verdict.kind]} shrink-0`} style={{ fontSize: '0.9rem', padding: '0.3rem 0.6rem' }}>
          {verdictLabel(verdict.kind, lang)}
        </span>
      </div>
      <p className="text-sm sm:text-base leading-snug m-0">{verdictReason(verdict, lang, fmt)}</p>

      {drop && priceNow != null && (
        <div
          data-drop-proof
          className="rounded-xl px-3 py-2.5 text-sm leading-snug"
          style={{ background: '#E6FAEC' }}
        >
          <div className="font-extrabold">
            {rtl ? 'ירידה מאומתת: ' : 'Verified drop: '}
            <span dir="ltr">−{drop.pct}%</span>
          </div>
          <div className="mt-0.5">
            {rtl
              ? `היה ${fmt(drop.wasPrice)} (${drop.seen} ימים, עד ${day(drop.wasDay)}). עכשיו ${fmt(priceNow)}.`
              : `Was ${fmt(drop.wasPrice)} (${drop.seen} daily readings, last on ${day(drop.wasDay)}). Now ${fmt(priceNow)}.`}
          </div>
          <div className="text-xs mt-0.5" style={{ color: '#5C554C' }}>
            {rtl ? 'מחירים שתיעדנו בעצמנו, לא מחיר מחירון של המוכר.' : 'Prices we recorded ourselves, not the seller’s list price.'}
          </div>
        </div>
      )}

      {cells.length > 0 && (
        <dl className="m-0 flex flex-col">
          {cells.map((c, i) => (
            <div
              key={c.label}
              className="flex items-baseline justify-between gap-3 py-1.5 text-sm"
              style={i > 0 ? { borderTop: '1px dashed var(--shopli-line-strong)' } : undefined}
            >
              <dt style={{ color: '#5C554C' }}>{c.label}</dt>
              <dd className="price-mono m-0 font-bold" dir="ltr">{c.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {spark.solid.length > 0 && (
        <figure className="m-0">
          <svg
            viewBox="0 0 320 72"
            className="w-full h-16"
            preserveAspectRatio="none"
            role="img"
            aria-label={
              rtl
                ? `מחיר ב-${verdict.spanDays} הימים האחרונים, בין ${fmt(verdict.low!)} ל-${fmt(verdict.high!)}`
                : `Price over the last ${verdict.spanDays} days, between ${fmt(verdict.low!)} and ${fmt(verdict.high!)}`
            }
            style={{ transform: rtl ? 'scaleX(-1)' : undefined }}
          >
            {spark.gaps.map((g) => (
              <polyline
                key={g}
                fill="none"
                stroke="#9A9184"
                strokeWidth="2"
                strokeDasharray="4 5"
                vectorEffect="non-scaling-stroke"
                points={g}
              />
            ))}
            {spark.solid.map((seg) => (
              <polyline
                key={seg}
                fill="none"
                stroke="#141414"
                strokeWidth="2.5"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                points={seg}
              />
            ))}
          </svg>
          <figcaption className="text-xs flex justify-between" style={{ color: '#5C554C' }}>
            <span>{rtl ? `לפני ${verdict.spanDays} ימים` : `${verdict.spanDays} days ago`}</span>
            <span>
              {spark.gaps.length > 0
                ? rtl ? 'מקווקו: ימים בלי נתונים' : 'Dashed: days we have no reading'
                : rtl ? 'מחיר שתיעדנו כל יום' : 'Price we record daily'}
            </span>
            <span>{rtl ? 'היום' : 'Today'}</span>
          </figcaption>
        </figure>
      )}
    </section>
  );
}
