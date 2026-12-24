import type { DropProof, Verdict } from '../lib/verdict';
import { verdictLabel, verdictReason } from '../lib/verdict';
import { PDP_COPY } from '../lib/pdp-copy';
import { numberLocale, oneDecimal, signedPrice, type PageLang } from '../lib/page-format';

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
  currency,
  currencySymbol,
  rtl,
  lang,
  drop,
  priceNow,
  priceDay,
}: {
  verdict: Verdict;
  /** Precomputed sparkline for a 320×72 box; empty when there is too little history. */
  spark: { solid: string[]; gaps: string[] };
  /** 0–100 positive feedback. */
  rating: number;
  ratingCount: number | null;
  currency: string;
  currencySymbol: string;
  rtl: boolean;
  lang: PageLang;
  /** Set only when our own daily readings back a drop. */
  drop?: DropProof | null;
  priceNow?: number;
  /** The day the price was read, when that was too long ago to judge it by. */
  priceDay?: string | null;
}) {
  const c = PDP_COPY[lang].check;
  const fmt = (n: number) => signedPrice(n, currency, currencySymbol, lang);
  const nf = (n: number) => n.toLocaleString(numberLocale(lang));
  const day = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : numberLocale(lang), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const stars = rating > 0 ? oneDecimal(rating / 20, lang, 1) : null;

  const oldPrice = priceDay && verdict.median != null && verdict.kind !== 'mixed' ? priceDay : null;
  const cells: Array<{ label: string; value: string }> = [];
  if (verdict.vsMedianPct != null && !priceDay) {
    cells.push({
      label: c.vsUsual,
      value:
        verdict.vsMedianPct === 0
          ? c.same
          : `${verdict.vsMedianPct > 0 ? '+' : '−'}${Math.abs(verdict.vsMedianPct)}%`,
    });
  }
  if (stars) {
    cells.push({
      label: c.buyers,
      value: ratingCount ? `${stars} · ${nf(ratingCount)}` : stars,
    });
  }
  if (verdict.perDay != null && verdict.perDay > 0) {
    cells.push({ label: c.selling, value: c.perDay(nf(verdict.perDay)) });
  }

  return (
    <section
      aria-label={c.label}
      className="relative mb-5 rounded-lg bg-white p-4 sm:p-5 flex flex-col gap-3"
      style={{ borderTop: '2px dashed var(--shopli-line-strong)', boxShadow: 'var(--shopli-shadow)', color: '#141414' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="price-mono m-0 text-xs tracking-[0.12em] uppercase flex-[1_1_5.6rem]" style={{ color: '#5C554C' }}>
          {c.heading}
          {verdict.spanDays && verdict.kind !== 'new' ? ` · ${c.days(verdict.spanDays)}` : ''}
        </p>
        <span className={`price-stamp price-stamp--${oldPrice ? 'plain' : STAMP[verdict.kind]} shrink-0 text-center`} style={{ fontSize: '0.9rem', padding: '0.3rem 0.6rem', maxWidth: '13rem', whiteSpace: 'normal' }}>
          {oldPrice ? c.old : verdictLabel(verdict.kind, lang)}
        </span>
      </div>
      <p className="text-sm sm:text-base leading-snug m-0">{oldPrice ? c.oldWhy(day(oldPrice), fmt(verdict.median!)) : verdictReason(verdict, lang, fmt)}</p>

      {drop && priceNow != null && (
        <div
          data-drop-proof
          className="rounded-xl px-3 py-2.5 text-sm leading-snug"
          style={{ background: '#E6FAEC' }}
        >
          <div className="font-extrabold">
            {c.drop}
            <span dir="ltr">−{drop.pct}%</span>
          </div>
          <div className="mt-0.5">
            {c.dropLine(fmt(drop.wasPrice), drop.seen, day(drop.wasDay), fmt(priceNow))}
          </div>
          <div className="text-xs mt-0.5" style={{ color: '#5C554C' }}>
            {c.dropNote}
          </div>
        </div>
      )}

      {cells.length > 0 && (
        <dl className="m-0 flex flex-col">
          {cells.map((cell, i) => (
            <div
              key={cell.label}
              className="flex items-baseline justify-between gap-3 py-1.5 text-sm"
              style={i > 0 ? { borderTop: '1px dashed var(--shopli-line-strong)' } : undefined}
            >
              <dt style={{ color: '#5C554C' }}>{cell.label}</dt>
              <dd className="price-mono m-0 font-bold" dir="ltr">{cell.value}</dd>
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
            aria-label={c.chart(verdict.spanDays, fmt(verdict.low!), fmt(verdict.high!))}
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
            <span>{priceDay ? c.days(verdict.spanDays) : c.daysAgo(verdict.spanDays)}</span>
            <span>
              {spark.gaps.length > 0 ? c.dashed : c.daily}
            </span>
            <span>{priceDay ? day(priceDay) : c.today}</span>
          </figcaption>
        </figure>
      )}
    </section>
  );
}
